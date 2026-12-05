from dataclasses import dataclass, field
from datetime import date, datetime
from enum import Enum
from typing import Generic, List, Optional, TypeVar

T = TypeVar("T")


class ProjectStatus(str, Enum):
    ACTIVE = "Active"
    ARCHIVED = "Archived"


class TaskStatus(str, Enum):
    TODO = "Todo"
    IN_PROGRESS = "In Progress"
    COMPLETED = "Completed"


class TaskPriority(str, Enum):
    LOW = "Low"
    MEDIUM = "Medium"
    HIGH = "High"


@dataclass(frozen=True)
class UserEntity:
    id: str
    email: str
    full_name: str
    password_hash: str
    is_active: bool
    created_at: datetime


@dataclass(frozen=True)
class MemberSummary:
    user_id: str
    full_name: str
    email: str
    joined_at: datetime


@dataclass(frozen=True)
class TaskAssigneeSummary:
    user_id: str
    full_name: str
    email: str


@dataclass
class ProjectEntity:
    id: str
    key: str
    name: str
    description: str
    status: ProjectStatus
    owner_id: str
    created_at: datetime
    updated_at: datetime
    member_ids: List[str] = field(default_factory=list)
    members: List[MemberSummary] = field(default_factory=list)
    task_count: int = 0
    completed_task_count: int = 0


@dataclass
class TaskEntity:
    id: str
    task_key: str
    project_id: str
    project_name: str
    project_owner_id: str
    project_member_ids: List[str]
    title: str
    description: str
    status: TaskStatus
    priority: TaskPriority
    due_date: Optional[date]
    assignee_id: Optional[str]
    assignee_name: Optional[str]
    created_by: str
    creator_name: str
    created_at: datetime
    updated_at: datetime
    assignee_ids: List[str] = field(default_factory=list)
    assignees: List[TaskAssigneeSummary] = field(default_factory=list)
    reassignment_remarks: str = ""

    def __post_init__(self) -> None:
        if not self.assignee_ids and self.assignee_id:
            self.assignee_ids = [self.assignee_id]

    @property
    def has_assignee(self) -> bool:
        return bool(self.assignee_ids or self.assignee_id)

    @property
    def has_required_info(self) -> bool:
        return bool(
            self.title
            and self.title.strip()
            and self.description
            and self.description.strip()
            and self.priority is not None
            and self.due_date is not None
            and self.has_assignee
        )


@dataclass(frozen=True)
class ActivityEntity:
    id: str
    project_id: Optional[str]
    task_id: Optional[str]
    actor_id: str
    actor_name: str
    action: str
    summary: str
    created_at: datetime


@dataclass(frozen=True)
class NotificationEntity:
    id: str
    user_id: str
    actor_id: str
    actor_name: str
    project_id: Optional[str]
    task_id: Optional[str]
    title: str
    message: str
    is_read: bool
    created_at: datetime
    priority: str = "Medium"


@dataclass(frozen=True)
class PaginatedResult(Generic[T]):
    items: List[T]
    total: int
    page: int
    page_size: int
    total_pages: int
