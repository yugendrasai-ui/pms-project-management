from fastapi import APIRouter, Depends

from app.api.deps import (
    get_current_user,
    get_dashboard_service,
    get_project_service,
    get_task_service,
)
from app.api.mappers import to_activity_out, to_project_out, to_task_out
from app.api.schemas import ApiResponse, DashboardOut
from app.application.dashboard_service import DashboardService
from app.application.project_service import ProjectService
from app.application.task_service import TaskService
from app.domain.entities import UserEntity

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("", response_model=ApiResponse[DashboardOut])
def get_dashboard(
    current_user: UserEntity = Depends(get_current_user),
    dashboard_service: DashboardService = Depends(get_dashboard_service),
    project_service: ProjectService = Depends(get_project_service),
    task_service: TaskService = Depends(get_task_service),
) -> ApiResponse[DashboardOut]:
    stats = dashboard_service.get_summary(current_user)
    return ApiResponse(
        data=DashboardOut(
            total_projects=stats.total_projects,
            active_projects=stats.active_projects,
            total_tasks=stats.total_tasks,
            completed_tasks=stats.completed_tasks,
            pending_tasks=stats.pending_tasks,
            status_counts=stats.status_counts,
            priority_counts=stats.priority_counts,
            recent_projects=[to_project_out(p, current_user, project_service) for p in stats.recent_projects],
            upcoming_tasks=[to_task_out(t, current_user, task_service) for t in stats.upcoming_tasks],
            recent_activity=[to_activity_out(a) for a in stats.recent_activity],
        )
    )
