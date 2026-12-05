from datetime import date, datetime
from typing import Any, Dict, Generic, List, Optional, TypeVar

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from app.domain.entities import ProjectStatus, TaskPriority, TaskStatus

T = TypeVar("T")


class ApiResponse(BaseModel, Generic[T]):
    success: bool = True
    data: T
    message: Optional[str] = None


class ErrorDetail(BaseModel):
    code: str
    message: str
    details: Dict[str, Any] = Field(default_factory=dict)


class ErrorResponse(BaseModel):
    success: bool = False
    error: ErrorDetail


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    email: EmailStr
    full_name: str
    created_at: datetime


class RegisterRequest(BaseModel):
    email: EmailStr
    full_name: str = Field(..., min_length=2, max_length=120)
    password: str = Field(..., min_length=8, max_length=128)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)


class RefreshRequest(BaseModel):
    refresh_token: str = Field(..., min_length=10)


class LogoutRequest(BaseModel):
    refresh_token: Optional[str] = None


class AuthOut(BaseModel):
    user: UserOut
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int


class PolicyDecisionOut(BaseModel):
    allowed: bool
    action: str
    rule_id: str
    reason: str


class MemberOut(BaseModel):
    user_id: str
    full_name: str
    email: EmailStr
    joined_at: datetime


class ProjectCreateRequest(BaseModel):
    key: str = Field(..., min_length=2, max_length=10, description="Short uppercase key, e.g. DOC")
    name: str = Field(..., min_length=2, max_length=140)
    description: str = Field(default="", max_length=2000)


class ProjectUpdateRequest(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=140)
    description: Optional[str] = Field(default=None, max_length=2000)
    status: Optional[ProjectStatus] = None


class ProjectAddMemberRequest(BaseModel):
    email: EmailStr


class ProjectOut(BaseModel):
    id: str
    key: str
    name: str
    description: str
    status: ProjectStatus
    owner_id: str
    created_at: datetime
    updated_at: datetime
    member_ids: List[str]
    members: List[MemberOut]
    task_count: int
    completed_task_count: int
    permissions: Dict[str, PolicyDecisionOut] = Field(default_factory=dict)


class TaskAssigneeOut(BaseModel):
    user_id: str
    full_name: str
    email: str


class TaskCreateRequest(BaseModel):
    title: str = Field(..., min_length=2, max_length=200)
    description: str = Field(default="", max_length=5000)
    status: TaskStatus = TaskStatus.TODO
    priority: TaskPriority = TaskPriority.MEDIUM
    due_date: Optional[date] = None
    assignee_id: Optional[str] = None
    assignee_ids: Optional[List[str]] = None


class TaskUpdateRequest(BaseModel):
    title: Optional[str] = Field(default=None, min_length=2, max_length=200)
    description: Optional[str] = Field(default=None, max_length=5000)
    status: Optional[TaskStatus] = None
    priority: Optional[TaskPriority] = None
    due_date: Optional[date] = None
    clear_due_date: bool = False
    assignee_id: Optional[str] = None
    clear_assignee: bool = False
    assignee_ids: Optional[List[str]] = None


class TaskReassignRequest(BaseModel):
    assignee_ids: List[str] = Field(..., min_length=1)
    remarks: str = Field(..., min_length=2, max_length=1000)
    reset_to_todo: bool = False


class TaskOut(BaseModel):
    id: str
    task_key: str
    project_id: str
    project_name: str
    project_owner_id: str
    title: str
    description: str
    status: TaskStatus
    priority: TaskPriority
    due_date: Optional[date]
    assignee_id: Optional[str]
    assignee_name: Optional[str]
    assignee_ids: List[str] = Field(default_factory=list)
    assignees: List[TaskAssigneeOut] = Field(default_factory=list)
    reassignment_remarks: str = ""
    created_by: str
    creator_name: str
    has_assignee: bool
    has_required_info: bool
    created_at: datetime
    updated_at: datetime
    permissions: Dict[str, PolicyDecisionOut] = Field(default_factory=dict)


class PaginatedTasksOut(BaseModel):
    items: List[TaskOut]
    total: int
    page: int
    page_size: int
    total_pages: int


class ActivityOut(BaseModel):
    id: str
    project_id: Optional[str]
    task_id: Optional[str]
    actor_id: str
    actor_name: str
    action: str
    summary: str
    created_at: datetime


class DashboardOut(BaseModel):
    total_projects: int
    active_projects: int
    total_tasks: int
    completed_tasks: int
    pending_tasks: int
    status_counts: Dict[str, int]
    priority_counts: Dict[str, int]
    recent_projects: List[ProjectOut]
    upcoming_tasks: List[TaskOut]
    recent_activity: List[ActivityOut]


class PolicyRuleOut(BaseModel):
    id: str
    action: str
    resource_type: str
    effect: str
    description: str
    deny_reason: str
    condition: Dict[str, Any]


class PolicySetOut(BaseModel):
    version: str
    model: str
    description: str
    policies: List[PolicyRuleOut]


class NotificationOut(BaseModel):
    id: str
    user_id: str
    actor_id: str
    actor_name: str
    project_id: Optional[str]
    task_id: Optional[str]
    title: str
    message: str
    priority: str = "Medium"
    is_read: bool
    created_at: datetime


class NotificationFeedOut(BaseModel):
    items: List[NotificationOut]
    unread_count: int
