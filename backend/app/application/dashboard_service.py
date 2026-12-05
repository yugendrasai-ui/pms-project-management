from dataclasses import dataclass
from typing import Dict, List

from app.authorization.pbac import PBACEngine
from app.domain.entities import (
    ActivityEntity,
    ProjectEntity,
    ProjectStatus,
    TaskEntity,
    TaskPriority,
    TaskStatus,
    UserEntity,
)
from app.domain.repositories import ActivityRepository, ProjectRepository, TaskRepository


@dataclass(frozen=True)
class DashboardStats:
    total_projects: int
    active_projects: int
    total_tasks: int
    completed_tasks: int
    pending_tasks: int
    status_counts: Dict[str, int]
    priority_counts: Dict[str, int]
    recent_projects: List[ProjectEntity]
    upcoming_tasks: List[TaskEntity]
    recent_activity: List[ActivityEntity]


class DashboardService:
    def __init__(
        self,
        project_repo: ProjectRepository,
        task_repo: TaskRepository,
        activity_repo: ActivityRepository,
        pbac: PBACEngine,
    ) -> None:
        self.project_repo = project_repo
        self.task_repo = task_repo
        self.activity_repo = activity_repo
        self.pbac = pbac

    def get_summary(self, user: UserEntity) -> DashboardStats:
        projects = [
            p
            for p in self.project_repo.list_for_user(user.id, allocated_only=True)
            if self.pbac.evaluate(user, "project:view", p).allowed
        ]
        all_tasks = self.task_repo.list_for_user_projects(
            user_id=user.id,
            page=1,
            page_size=500,
            allocated_only=True,
        ).items

        total_projects = len(projects)
        active_projects = sum(1 for p in projects if p.status == ProjectStatus.ACTIVE)
        total_tasks = len(all_tasks)
        completed_tasks = sum(1 for t in all_tasks if t.status == TaskStatus.COMPLETED)
        pending_tasks = total_tasks - completed_tasks

        status_counts = {
            TaskStatus.TODO.value: sum(1 for t in all_tasks if t.status == TaskStatus.TODO),
            TaskStatus.IN_PROGRESS.value: sum(1 for t in all_tasks if t.status == TaskStatus.IN_PROGRESS),
            TaskStatus.COMPLETED.value: completed_tasks,
        }
        priority_counts = {
            TaskPriority.HIGH.value: sum(1 for t in all_tasks if t.priority == TaskPriority.HIGH),
            TaskPriority.MEDIUM.value: sum(1 for t in all_tasks if t.priority == TaskPriority.MEDIUM),
            TaskPriority.LOW.value: sum(1 for t in all_tasks if t.priority == TaskPriority.LOW),
        }

        recent_tasks = all_tasks[:6]
        activity = self.activity_repo.list_workspace_recent(limit=20)

        return DashboardStats(
            total_projects=total_projects,
            active_projects=active_projects,
            total_tasks=total_tasks,
            completed_tasks=completed_tasks,
            pending_tasks=pending_tasks,
            status_counts=status_counts,
            priority_counts=priority_counts,
            recent_projects=projects[:6],
            upcoming_tasks=recent_tasks,
            recent_activity=activity,
        )
