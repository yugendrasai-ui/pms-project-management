from typing import List, Optional

from fastapi import APIRouter, Depends, Query, status

from app.api.deps import get_current_user, get_task_service
from app.api.mappers import to_activity_out, to_task_out
from app.api.schemas import (
    ActivityOut,
    ApiResponse,
    PaginatedTasksOut,
    TaskCreateRequest,
    TaskOut,
    TaskReassignRequest,
    TaskUpdateRequest,
)
from app.application.task_service import TaskService
from app.domain.entities import TaskPriority, TaskStatus, UserEntity

router = APIRouter(tags=["Tasks"])


@router.get("/projects/{project_id}/tasks", response_model=ApiResponse[PaginatedTasksOut])
def list_project_tasks(
    project_id: str,
    search: Optional[str] = Query(default=None, max_length=120),
    status_filter: Optional[TaskStatus] = Query(default=None, alias="status"),
    priority: Optional[TaskPriority] = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
    current_user: UserEntity = Depends(get_current_user),
    task_service: TaskService = Depends(get_task_service),
) -> ApiResponse[PaginatedTasksOut]:
    result = task_service.list_project_tasks(
        user=current_user,
        project_id=project_id,
        search=search,
        status=status_filter,
        priority=priority,
        page=page,
        page_size=page_size,
    )
    return ApiResponse(
        data=PaginatedTasksOut(
            items=[to_task_out(t, current_user, task_service) for t in result.items],
            total=result.total,
            page=result.page,
            page_size=result.page_size,
            total_pages=result.total_pages,
        )
    )


@router.post(
    "/projects/{project_id}/tasks",
    response_model=ApiResponse[TaskOut],
    status_code=status.HTTP_201_CREATED,
)
def create_task(
    project_id: str,
    payload: TaskCreateRequest,
    current_user: UserEntity = Depends(get_current_user),
    task_service: TaskService = Depends(get_task_service),
) -> ApiResponse[TaskOut]:
    task = task_service.create_task(
        user=current_user,
        project_id=project_id,
        title=payload.title,
        description=payload.description,
        status=payload.status,
        priority=payload.priority,
        due_date=payload.due_date,
        assignee_id=payload.assignee_id,
        assignee_ids=payload.assignee_ids,
    )
    return ApiResponse(data=to_task_out(task, current_user, task_service), message="Task created")


@router.get("/tasks", response_model=ApiResponse[PaginatedTasksOut])
def list_accessible_tasks(
    search: Optional[str] = Query(default=None, max_length=120),
    status_filter: Optional[TaskStatus] = Query(default=None, alias="status"),
    priority: Optional[TaskPriority] = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
    current_user: UserEntity = Depends(get_current_user),
    task_service: TaskService = Depends(get_task_service),
) -> ApiResponse[PaginatedTasksOut]:
    result = task_service.list_all_accessible_tasks(
        user=current_user,
        search=search,
        status=status_filter,
        priority=priority,
        page=page,
        page_size=page_size,
    )
    return ApiResponse(
        data=PaginatedTasksOut(
            items=[to_task_out(t, current_user, task_service) for t in result.items],
            total=result.total,
            page=result.page,
            page_size=result.page_size,
            total_pages=result.total_pages,
        )
    )


@router.get("/tasks/{task_id}", response_model=ApiResponse[TaskOut])
def get_task(
    task_id: str,
    current_user: UserEntity = Depends(get_current_user),
    task_service: TaskService = Depends(get_task_service),
) -> ApiResponse[TaskOut]:
    task = task_service.get_task(user=current_user, task_id=task_id)
    return ApiResponse(data=to_task_out(task, current_user, task_service))


@router.get("/tasks/{task_id}/activity", response_model=ApiResponse[List[ActivityOut]])
def get_task_activity(
    task_id: str,
    current_user: UserEntity = Depends(get_current_user),
    task_service: TaskService = Depends(get_task_service),
) -> ApiResponse[List[ActivityOut]]:
    entries = task_service.get_task_activity(user=current_user, task_id=task_id)
    return ApiResponse(data=[to_activity_out(item) for item in entries])


@router.patch("/tasks/{task_id}", response_model=ApiResponse[TaskOut])
def update_task(
    task_id: str,
    payload: TaskUpdateRequest,
    current_user: UserEntity = Depends(get_current_user),
    task_service: TaskService = Depends(get_task_service),
) -> ApiResponse[TaskOut]:
    task = task_service.update_task(
        user=current_user,
        task_id=task_id,
        title=payload.title,
        description=payload.description,
        status=payload.status,
        priority=payload.priority,
        due_date=payload.due_date,
        clear_due_date=payload.clear_due_date,
        assignee_id=payload.assignee_id,
        clear_assignee=payload.clear_assignee,
        assignee_ids=payload.assignee_ids,
    )
    return ApiResponse(data=to_task_out(task, current_user, task_service), message="Task updated")


@router.post("/tasks/{task_id}/reassign", response_model=ApiResponse[TaskOut])
def reassign_task(
    task_id: str,
    payload: TaskReassignRequest,
    current_user: UserEntity = Depends(get_current_user),
    task_service: TaskService = Depends(get_task_service),
) -> ApiResponse[TaskOut]:
    task = task_service.reassign_task(
        user=current_user,
        task_id=task_id,
        assignee_ids=payload.assignee_ids,
        remarks=payload.remarks,
        reset_to_todo=payload.reset_to_todo,
    )
    return ApiResponse(data=to_task_out(task, current_user, task_service), message="Task reassigned")


@router.delete("/tasks/{task_id}", response_model=ApiResponse[dict])
def delete_task(
    task_id: str,
    current_user: UserEntity = Depends(get_current_user),
    task_service: TaskService = Depends(get_task_service),
) -> ApiResponse[dict]:
    task_service.delete_task(user=current_user, task_id=task_id)
    return ApiResponse(data={"deleted": True, "task_id": task_id}, message="Task deleted")
