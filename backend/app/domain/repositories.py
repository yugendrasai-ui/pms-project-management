from abc import ABC, abstractmethod
from datetime import datetime
from typing import List, Optional, Tuple

from app.domain.entities import (
    ActivityEntity,
    NotificationEntity,
    PaginatedResult,
    ProjectEntity,
    TaskEntity,
    TaskPriority,
    TaskStatus,
    UserEntity,
)


class UserRepository(ABC):
    @abstractmethod
    def get_by_id(self, user_id: str) -> Optional[UserEntity]: ...

    @abstractmethod
    def get_by_email(self, email: str) -> Optional[UserEntity]: ...

    @abstractmethod
    def create(self, email: str, full_name: str, password_hash: str) -> UserEntity: ...

    @abstractmethod
    def list_all(self, query: Optional[str] = None) -> List[UserEntity]: ...

    @abstractmethod
    def delete(self, user_id: str) -> None: ...


class TokenRepository(ABC):
    @abstractmethod
    def store_refresh_token(self, user_id: str, token_hash: str, expires_at: datetime) -> None: ...

    @abstractmethod
    def get_valid_refresh_token(self, token_hash: str) -> Optional[Tuple[str, str]]: ...

    @abstractmethod
    def revoke_refresh_token(self, token_hash: str) -> None: ...

    @abstractmethod
    def revoke_all_user_refresh_tokens(self, user_id: str) -> None: ...

    @abstractmethod
    def revoke_access_jti(self, jti: str, expires_at: datetime) -> None: ...

    @abstractmethod
    def is_access_jti_revoked(self, jti: str) -> bool: ...


class ProjectRepository(ABC):
    @abstractmethod
    def get_by_id(self, project_id: str) -> Optional[ProjectEntity]: ...

    @abstractmethod
    def list_for_user(
        self,
        user_id: str,
        search: Optional[str] = None,
        allocated_only: bool = False,
    ) -> List[ProjectEntity]: ...

    @abstractmethod
    def create(self, key: str, name: str, description: str, owner_id: str) -> ProjectEntity: ...

    @abstractmethod
    def update(self, project_id: str, name: str, description: str, status: str) -> ProjectEntity: ...

    @abstractmethod
    def delete(self, project_id: str) -> None: ...

    @abstractmethod
    def add_member(self, project_id: str, user_id: str) -> ProjectEntity: ...

    @abstractmethod
    def remove_member(self, project_id: str, user_id: str) -> ProjectEntity: ...

    @abstractmethod
    def key_exists(self, key: str) -> bool: ...


class TaskRepository(ABC):
    @abstractmethod
    def get_by_id(self, task_id: str) -> Optional[TaskEntity]: ...

    @abstractmethod
    def list_for_project(
        self,
        project_id: str,
        search: Optional[str] = None,
        status: Optional[TaskStatus] = None,
        priority: Optional[TaskPriority] = None,
        page: int = 1,
        page_size: int = 10,
        visible_to_user_id: Optional[str] = None,
    ) -> PaginatedResult[TaskEntity]: ...

    @abstractmethod
    def list_for_user_projects(
        self,
        user_id: str,
        search: Optional[str] = None,
        status: Optional[TaskStatus] = None,
        priority: Optional[TaskPriority] = None,
        page: int = 1,
        page_size: int = 10,
        allocated_only: bool = True,
    ) -> PaginatedResult[TaskEntity]: ...

    @abstractmethod
    def create(
        self,
        project_id: str,
        task_key: str,
        title: str,
        description: str,
        status: TaskStatus,
        priority: TaskPriority,
        due_date,
        assignee_id: Optional[str],
        created_by: str,
        assignee_ids: Optional[List[str]] = None,
    ) -> TaskEntity: ...

    @abstractmethod
    def update(
        self,
        task_id: str,
        title: str,
        description: str,
        status: TaskStatus,
        priority: TaskPriority,
        due_date,
        assignee_id: Optional[str],
        assignee_ids: Optional[List[str]] = None,
        reassignment_remarks: Optional[str] = None,
    ) -> TaskEntity: ...

    @abstractmethod
    def delete(self, task_id: str) -> None: ...

    @abstractmethod
    def next_task_number(self, project_id: str) -> int: ...


class ActivityRepository(ABC):
    @abstractmethod
    def log(
        self,
        actor_id: str,
        action: str,
        summary: str,
        project_id: Optional[str] = None,
        task_id: Optional[str] = None,
    ) -> ActivityEntity: ...

    @abstractmethod
    def list_for_user_projects(self, user_id: str, limit: int = 15) -> List[ActivityEntity]: ...

    @abstractmethod
    def list_workspace_recent(self, limit: int = 25) -> List[ActivityEntity]: ...

    @abstractmethod
    def list_for_task(self, task_id: str, limit: int = 30) -> List[ActivityEntity]: ...


class NotificationRepository(ABC):
    @abstractmethod
    def create(
        self,
        user_id: str,
        actor_id: str,
        title: str,
        message: str,
        project_id: Optional[str] = None,
        task_id: Optional[str] = None,
        priority: str = "Medium",
    ) -> NotificationEntity: ...

    @abstractmethod
    def list_for_user(self, user_id: str, limit: int = 25) -> List[NotificationEntity]: ...

    @abstractmethod
    def count_unread(self, user_id: str) -> int: ...

    @abstractmethod
    def mark_read(self, notification_id: str, user_id: str) -> Optional[NotificationEntity]: ...

    @abstractmethod
    def mark_all_read(self, user_id: str) -> int: ...
