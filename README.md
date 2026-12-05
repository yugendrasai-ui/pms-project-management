# PMS: Lightweight Project Management System

PMS is a full-stack project and task management platform built with **FastAPI**, **React (TypeScript)**, **PostgreSQL**, and **Docker Compose**. Every protected operation is governed by a centralized, YAML-configurable **Policy-Based Access Control (PBAC)** layer (`authorize(user, action, resource)`) with zero Role-Based Access Control (RBAC).

---

## Project Overview

PMS enables engineering teams to organize projects, manage project memberships, and track tasks across Todo, In Progress, and Completed states while making authorization rules explicit and auditable:

- **JWT Authentication + Rotating Refresh Tokens**: User registration, login, logout (immediate access-token `jti` revocation + refresh-token invalidation), bcrypt password hashing, and silent token refresh.
- **Centralized PBAC Engine (`backend/app/authorization/`)**: Declarative policies defined in `backend/config/policies.yaml` evaluate user attributes, resource ownership/membership, and task state/completion readiness.
- **Project & Member Management**: Create, view (member-scoped), update/archive (owner-only), delete (owner-only), and add/remove team members by email.
- **Task Management**: Create, view, edit, delete, search, filter by status/priority, paginate, and update status via drag-and-drop Kanban board or accessible table dropdowns.
- **Live Dashboard & Audit Trail**: Real-time database counts (Total Projects, Active Projects, Total Tasks, Completed Tasks, Pending Tasks), live SVG Task Status Donut Chart, Status/Priority Bar Chart, and chronological activity timeline + project teammates feed.
- **Policy Inspector (`/policies`)**: Read-only workspace view exposing the live YAML PBAC rules and condition ASTs.

---

## Architecture Overview

The backend follows **Clean Architecture** with strict dependency direction (`API -> Application -> Domain <- Infrastructure`):

```text
backend/
├── alembic/                 # Relational schema migrations (PostgreSQL & SQLite)
├── config/
│   └── policies.yaml        # Declarative PBAC rules (no RBAC)
└── app/
    ├── domain/              # Pure dataclasses, enums, and repository interfaces
    ├── authorization/       # YAML loader & PBAC evaluator: authorize(user, action, resource)
    ├── application/         # Use-case services (Auth, Project, Task, Dashboard)
    ├── infrastructure/      # SQLAlchemy 2.0 ORM models and concrete repositories
    ├── core/                # Env config, JSON structured logging, JWT/bcrypt, exceptions
    └── api/                 # FastAPI routers, Pydantic v2 envelopes, dependency wiring
```

### Centralized PBAC Policies (`backend/config/policies.yaml`)

| Rule ID | Action | Policy Rule |
| :--- | :--- | :--- |
| `PBAC-PROJ-01` | `project:view` | User must be the project owner or in `resource.member_ids`. |
| `PBAC-PROJ-02` | `project:update` | Only `resource.owner_id == user.id` may update project details. |
| `PBAC-PROJ-03` | `project:delete` | Only `resource.owner_id == user.id` may delete a project. |
| `PBAC-PROJ-04` | `project:manage_members` | Only `resource.owner_id == user.id` may add or remove members. |
| `PBAC-TASK-01` | `task:view` | User must belong to the parent project's members. |
| `PBAC-TASK-02` | `task:create` | Only members of the project may create tasks. |
| `PBAC-TASK-03` | `task:update` | User must be a project member AND (`created_by == user.id` or `assignee_id == user.id`). |
| `PBAC-TASK-04` | `task:delete` | User must be `project_owner_id == user.id` AND `task.status == "Todo"`. |
| `PBAC-TASK-05` | `task:complete` | Requires `task:update` permission PLUS `has_assignee` and `has_required_info` (`title`, `description`, `priority`, `due_date`, `assignee_id`). |

---

## Technology Choices

| Layer | Technology | Rationale |
| :--- | :--- | :--- |
| **Backend API** | FastAPI + Pydantic v2 | Strong typing, async/middleware ergonomics, automatic OpenAPI/Swagger generation. |
| **Persistence** | PostgreSQL 16 + SQLAlchemy 2.0 + Alembic | Relational integrity, composite indexes, reproducible schema migrations; SQLite supported for isolated test runs. |
| **Auth** | PyJWT + `bcrypt` | Explicit JWT `jti` blocklist on logout plus rotating hashed refresh tokens in DB. |
| **PBAC** | PyYAML + custom AST evaluator | Human-editable policy definitions decoupled from controllers and services. |
| **Frontend** | React 18 + TypeScript + Vite | Fast builds, strict type safety, accessible component primitives, zero UI framework lock-in. |
| **Containers** | Docker + Docker Compose + Nginx | Single-command multi-service startup with DB healthchecks and `/api` reverse proxy. |

---

## Docker Instructions (Recommended)

Start PostgreSQL, FastAPI (with automatic `alembic upgrade head`), and the Nginx-served React frontend with one command:

```bash
cp .env.example .env   # Optional: defaults are configured for local Docker Compose
docker compose up --build
```

- **Web Application**: `http://localhost:8080`
- **Backend API**: `http://localhost:8000/api/v1`
- **Swagger / OpenAPI Docs**: `http://localhost:8000/docs` (also proxied at `http://localhost:8080/docs`)

To stop and remove containers (add `-v` to wipe the Postgres volume):

```bash
docker compose down
```

---

## Cloud Deployment (Render Blueprint)

The repository includes [`render.yaml`](render.yaml) and [`Dockerfile.render`](Dockerfile.render) to deploy **PostgreSQL** (`pms-db`) and a unified **Dockerized FastAPI + React web service** (`pms-app`) on Render's free tier:

1. Sign in to `https://dashboard.render.com` with your GitHub account.
2. Click **New +** -> **Blueprint** and select `yugendrasai-ui/pms-project-management`.
3. Click **Apply** to provision `pms-db` and `pms-app` (runs `alembic upgrade head`, seeds sample Indian projects on startup via `SEED_DEMO_DATA=true`, and serves the React SPA alongside `/api/v1` and `/docs`).

---

## Local Setup Instructions (Without Docker)

### 1. Backend

```bash
cd backend
python -m venv .venv
# Windows PowerShell: .\.venv\Scripts\Activate.ps1
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

Run backend unit & API tests:

```bash
cd backend
pytest
```

Optional sample data seed (adds Indian sample team members, projects, and tasks):

```bash
cd backend
python -m app.seed
```

Sample seeded credentials (password: `DemoPass123!` for all):
- `aarav.sharma@pms.dev` (Aarav Sharma, owner of `PAY`)
- `priya.nair@pms.dev` (Priya Nair, owner of `KYC`)
- `karthik.reddy@pms.dev` (Karthik Reddy, owner of `INFRA`)
- `rohan.verma@pms.dev`, `ananya.iyer@pms.dev`, `sneha.kulkarni@pms.dev`

### 2. Frontend

```bash
cd frontend
npm install
npm test
npm run build
npm run dev
```

Vite serves the frontend on `http://localhost:5173` and proxies `/api` requests to `http://localhost:8000`.

---

## Environment Variables

See [`.env.example`](.env.example) for the complete template:

| Variable | Default (Dev / Compose) | Description |
| :--- | :--- | :--- |
| `APP_NAME` | `PMS` | Application title shown in OpenAPI and logs. |
| `ENVIRONMENT` | `development` | Runtime environment identifier. |
| `LOG_LEVEL` | `INFO` | Structured JSON logger level. |
| `JWT_SECRET_KEY` | dev placeholder | Secret key used to sign HS256 JWT access tokens. Replace in production. |
| `JWT_ALGORITHM` | `HS256` | JWT signing algorithm. |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `30` | Access token lifetime in minutes. |
| `REFRESH_TOKEN_EXPIRE_DAYS` | `7` | Refresh token lifetime in days. |
| `DATABASE_URL` | `postgresql+psycopg://...` | SQLAlchemy connection string (PostgreSQL or SQLite). |
| `POSTGRES_DB` | `docket` | PostgreSQL database name for Docker Compose. |
| `POSTGRES_USER` | `docket` | PostgreSQL username for Docker Compose. |
| `POSTGRES_PASSWORD` | `docket_dev_pass` | PostgreSQL password for Docker Compose. |
| `CORS_ORIGINS` | `http://localhost:5173,...` | Comma-separated allowed CORS origins. |
| `PBAC_POLICY_PATH` | `config/policies.yaml` | Path to the YAML PBAC policy definition file. |
| `VITE_API_BASE_URL` | `/api/v1` | Base path used by the React API client. |

---

## API Documentation

- **Interactive Swagger UI**: `/docs`
- **ReDoc**: `/redoc`
- **OpenAPI Schema**: `/openapi.json`
- **Postman Collection**: [`docs/docket.postman_collection.json`](docs/docket.postman_collection.json)

### Key Endpoints (`/api/v1`)

- `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me`
- `GET /users?q=`
- `GET /dashboard`
- `GET /projects`, `POST /projects`, `GET /projects/{id}`, `PATCH /projects/{id}`, `DELETE /projects/{id}`
- `POST /projects/{id}/members`, `DELETE /projects/{id}/members/{user_id}`
- `GET /projects/{id}/tasks` (`search`, `status`, `priority`, `page`, `page_size`), `POST /projects/{id}/tasks`
- `GET /tasks/{id}`, `PATCH /tasks/{id}`, `DELETE /tasks/{id}`, `GET /tasks/{id}/activity`
- `GET /policies`

All responses use a consistent envelope: `{"success": true, "data": ...}` on success and `{"success": false, "error": {"code": "...", "message": "...", "details": {...}}}` on failure.

---

## Assumptions & Trade-offs

- **PBAC over RBAC**: No `role` column exists on users or project memberships. Every rule inspects ownership (`owner_id`, `created_by`), assignment (`assignee_id`), membership (`member_ids`), or task state (`status`, `has_required_info`).
- **Task Completion Fields**: Under `PBAC-TASK-05`, "all required task information has been completed" is enforced as non-empty `title`, non-empty `description`, `priority`, `due_date`, and `assignee_id`.
- **Token Revocation Storage**: Revoked JWT `jti` entries and hashed refresh tokens are stored in relational tables (`revoked_tokens`, `refresh_tokens`) to avoid requiring an extra Redis service while remaining ACID-safe. At higher scale, `revoked_tokens` can be moved to Redis with TTL matching token expiration.
- **SQLite vs. PostgreSQL**: PostgreSQL 16 is the primary database in Docker Compose; SQLite with `PRAGMA foreign_keys=ON` enables zero-dependency local testing and fast CI execution.
