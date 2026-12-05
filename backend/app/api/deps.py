from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.application.auth_service import AuthService
from app.application.dashboard_service import DashboardService
from app.application.notification_service import NotificationService
from app.application.project_service import ProjectService
from app.application.task_service import TaskService
from app.authorization.pbac import PBACEngine, get_pbac_engine
from app.core.exceptions import AuthenticationError
from app.domain.entities import UserEntity
from app.infrastructure.database import get_db
from app.infrastructure.repositories import (
    SQLAlchemyActivityRepository,
    SQLAlchemyNotificationRepository,
    SQLAlchemyProjectRepository,
    SQLAlchemyTaskRepository,
    SQLAlchemyTokenRepository,
    SQLAlchemyUserRepository,
)

bearer_scheme = HTTPBearer(auto_error=False)


def get_auth_service(db: Session = Depends(get_db)) -> AuthService:
    return AuthService(
        user_repo=SQLAlchemyUserRepository(db),
        token_repo=SQLAlchemyTokenRepository(db),
    )


def get_project_service(
    db: Session = Depends(get_db),
    pbac: PBACEngine = Depends(get_pbac_engine),
) -> ProjectService:
    return ProjectService(
        project_repo=SQLAlchemyProjectRepository(db),
        user_repo=SQLAlchemyUserRepository(db),
        activity_repo=SQLAlchemyActivityRepository(db),
        pbac=pbac,
    )


def get_task_service(
    db: Session = Depends(get_db),
    pbac: PBACEngine = Depends(get_pbac_engine),
) -> TaskService:
    return TaskService(
        task_repo=SQLAlchemyTaskRepository(db),
        project_repo=SQLAlchemyProjectRepository(db),
        activity_repo=SQLAlchemyActivityRepository(db),
        pbac=pbac,
        notification_repo=SQLAlchemyNotificationRepository(db),
    )


def get_notification_service(db: Session = Depends(get_db)) -> NotificationService:
    return NotificationService(notification_repo=SQLAlchemyNotificationRepository(db))


def get_dashboard_service(
    db: Session = Depends(get_db),
    pbac: PBACEngine = Depends(get_pbac_engine),
) -> DashboardService:
    return DashboardService(
        project_repo=SQLAlchemyProjectRepository(db),
        task_repo=SQLAlchemyTaskRepository(db),
        activity_repo=SQLAlchemyActivityRepository(db),
        pbac=pbac,
    )


def get_current_token(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> str:
    if credentials is None or credentials.scheme.lower() != "bearer" or not credentials.credentials:
        raise AuthenticationError("Bearer access token is required.", code="MISSING_TOKEN")
    return credentials.credentials


def get_current_user(
    token: str = Depends(get_current_token),
    auth_service: AuthService = Depends(get_auth_service),
) -> UserEntity:
    return auth_service.validate_access_token(token)
