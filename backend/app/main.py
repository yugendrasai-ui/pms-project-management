from contextlib import asynccontextmanager
from datetime import datetime, timezone
import logging
from pathlib import Path
import time
import uuid

from fastapi import FastAPI, HTTPException, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text

from app.api.routers import activity, auth, dashboard, health, notifications, policies, projects, tasks, users
from app.api.schemas import ErrorDetail, ErrorResponse
from app.authorization.pbac import get_pbac_engine
from app.core.config import get_settings
from app.core.exceptions import AppError
from app.core.logging import configure_logging
from app.infrastructure.database import Base, engine
from app.seed import seed_database

logger = logging.getLogger("docket.api")


def create_app() -> FastAPI:
    settings = get_settings()
    configure_logging(settings.log_level)

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        # Ensure PBAC policy YAML loads cleanly on boot; tables are created via Alembic in Docker
        # and auto-created only if running locally against SQLite without Alembic.
        get_pbac_engine()
        if settings.database_url.startswith("sqlite"):
            Base.metadata.create_all(bind=engine)
            with engine.begin() as conn:
                cols = {row[1] for row in conn.execute(text("PRAGMA table_info(tasks)")).fetchall()}
                if "reassignment_remarks" not in cols:
                    conn.execute(text("ALTER TABLE tasks ADD COLUMN reassignment_remarks TEXT NOT NULL DEFAULT ''"))
                notif_cols = {row[1] for row in conn.execute(text("PRAGMA table_info(notifications)")).fetchall()}
                if "priority" not in notif_cols:
                    conn.execute(text("ALTER TABLE notifications ADD COLUMN priority TEXT NOT NULL DEFAULT 'Medium'"))
                missing_links = conn.execute(
                    text(
                        "SELECT id, assignee_id FROM tasks "
                        "WHERE assignee_id IS NOT NULL "
                        "AND id NOT IN (SELECT task_id FROM task_assignees)"
                    )
                ).fetchall()
                now = datetime.now(timezone.utc)
                for tid, uid in missing_links:
                    conn.execute(
                        text(
                            "INSERT INTO task_assignees (id, task_id, user_id, assigned_at) "
                            "VALUES (:id, :task_id, :user_id, :assigned_at)"
                        ),
                        {"id": str(uuid.uuid4()), "task_id": tid, "user_id": uid, "assigned_at": now},
                    )
        if settings.seed_demo_data:
            try:
                seed_database()
            except Exception as exc:
                logger.warning("Skipping demo seed on startup: %s", exc)
        yield

    app = FastAPI(
        title=f"{settings.app_name} API",
        version="1.0.0",
        description=(
            "Lightweight Project Management Platform API featuring JWT authentication, "
            "Clean Architecture, and centralized YAML-configurable Policy-Based Access Control (PBAC)."
        ),
        docs_url="/docs",
        redoc_url="/redoc",
        openapi_url="/openapi.json",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_origin_regex=settings.cors_origin_regex,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.middleware("http")
    async def request_logging_middleware(request: Request, call_next):
        request_id = request.headers.get("X-Request-ID") or str(uuid.uuid4())
        start = time.perf_counter()
        response = await call_next(request)
        duration_ms = round((time.perf_counter() - start) * 1000, 2)
        response.headers["X-Request-ID"] = request_id
        logger.info(
            "%s %s -> %s (%.2fms)",
            request.method,
            request.url.path,
            response.status_code,
            duration_ms,
            extra={"request_id": request_id},
        )
        return response

    @app.exception_handler(AppError)
    async def handle_app_error(_request: Request, exc: AppError) -> JSONResponse:
        body = ErrorResponse(
            error=ErrorDetail(
                code=exc.code,
                message=exc.message,
                details=exc.details,
            )
        )
        return JSONResponse(status_code=exc.status_code, content=body.model_dump())

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(_request: Request, exc: RequestValidationError) -> JSONResponse:
        fields = [
            {
                "field": ".".join(str(part) for part in err.get("loc", []) if part != "body"),
                "message": err.get("msg", "Invalid value"),
            }
            for err in exc.errors()
        ]
        body = ErrorResponse(
            error=ErrorDetail(
                code="VALIDATION_ERROR",
                message="Request validation failed.",
                details={"fields": fields},
            )
        )
        return JSONResponse(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, content=body.model_dump())

    @app.exception_handler(Exception)
    async def handle_unexpected_error(_request: Request, exc: Exception) -> JSONResponse:
        logger.exception("Unhandled server error: %s", exc)
        body = ErrorResponse(
            error=ErrorDetail(
                code="INTERNAL_SERVER_ERROR",
                message="An unexpected internal error occurred.",
                details={},
            )
        )
        return JSONResponse(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, content=body.model_dump())

    api_prefix = "/api/v1"
    app.include_router(health.router, prefix=api_prefix)
    app.include_router(auth.router, prefix=api_prefix)
    app.include_router(projects.router, prefix=api_prefix)
    app.include_router(tasks.router, prefix=api_prefix)
    app.include_router(dashboard.router, prefix=api_prefix)
    app.include_router(policies.router, prefix=api_prefix)
    app.include_router(users.router, prefix=api_prefix)
    app.include_router(notifications.router, prefix=api_prefix)
    app.include_router(activity.router, prefix=api_prefix)

    if settings.static_dir:
        static_root = Path(settings.static_dir)
        assets_dir = static_root / "assets"
        if assets_dir.exists():
            app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

        index_file = static_root / "index.html"
        if index_file.exists():
            @app.get("/{full_path:path}", include_in_schema=False)
            def serve_spa(full_path: str):
                if full_path.startswith("api/") or full_path in {"docs", "redoc", "openapi.json"}:
                    raise HTTPException(status_code=404, detail="Not found")
                candidate = static_root / full_path
                if full_path and candidate.is_file():
                    return FileResponse(candidate)
                return FileResponse(index_file)

    return app


app = create_app()
