from datetime import date, datetime, timezone
from typing import Dict, List, Optional

from app.authorization.pbac import PBACEngine, PolicyDecision
from app.core.exceptions import NotFoundError, ValidationAppError
from app.domain.entities import (
    ActivityEntity,
    PaginatedResult,
    TaskEntity,
    TaskPriority,
    TaskStatus,
    UserEntity,
)
from app.domain.repositories import (
    ActivityRepository,
    NotificationRepository,
    ProjectRepository,
    TaskRepository,
)


class TaskService:
    def __init__(
        self,
        task_repo: TaskRepository,
        project_repo: ProjectRepository,
        activity_repo: ActivityRepository,
        pbac: PBACEngine,
        notification_repo: Optional[NotificationRepository] = None,
    ) -> None:
        self.task_repo = task_repo
        self.project_repo = project_repo
        self.activity_repo = activity_repo
        self.pbac = pbac
        self.notification_repo = notification_repo

    def list_project_tasks(
        self,
        user: UserEntity,
        project_id: str,
        search: Optional[str] = None,
        status: Optional[TaskStatus] = None,
        priority: Optional[TaskPriority] = None,
        page: int = 1,
        page_size: int = 10,
    ) -> PaginatedResult[TaskEntity]:
        project = self.project_repo.get_by_id(project_id)
        if project is None:
            raise NotFoundError("Project")
        self.pbac.authorize(user, "project:view", project)
        return self.task_repo.list_for_project(
            project_id=project_id,
            search=search,
            status=status,
            priority=priority,
            page=page,
            page_size=page_size,
        )

    def list_all_accessible_tasks(
        self,
        user: UserEntity,
        search: Optional[str] = None,
        status: Optional[TaskStatus] = None,
        priority: Optional[TaskPriority] = None,
        page: int = 1,
        page_size: int = 10,
    ) -> PaginatedResult[TaskEntity]:
        return self.task_repo.list_for_user_projects(
            user_id=user.id,
            search=search,
            status=status,
            priority=priority,
            page=page,
            page_size=page_size,
        )

    def get_task(self, user: UserEntity, task_id: str) -> TaskEntity:
        task = self.task_repo.get_by_id(task_id)
        if task is None:
            raise NotFoundError("Task")
        self.pbac.authorize(user, "task:view", task)
        return task

    def get_task_activity(self, user: UserEntity, task_id: str) -> List[ActivityEntity]:
        task = self.get_task(user, task_id)
        return self.activity_repo.list_for_task(task.id)

    def create_task(
        self,
        user: UserEntity,
        project_id: str,
        title: str,
        description: str = "",
        status: TaskStatus = TaskStatus.TODO,
        priority: TaskPriority = TaskPriority.MEDIUM,
        due_date: Optional[date] = None,
        assignee_id: Optional[str] = None,
    ) -> TaskEntity:
        project = self.project_repo.get_by_id(project_id)
        if project is None:
            raise NotFoundError("Project")
        self.pbac.authorize(user, "task:create", project)

        if not title.strip():
            raise ValidationAppError("Task title is required.")
        if assignee_id and assignee_id not in project.member_ids:
            raise ValidationAppError("Assignee must be a member of the project.")

        if status == TaskStatus.COMPLETED:
            candidate = TaskEntity(
                id="pending",
                task_key=f"{project.key}-0",
                project_id=project.id,
                project_name=project.name,
                project_owner_id=project.owner_id,
                project_member_ids=project.member_ids,
                title=title.strip(),
                description=description.strip(),
                status=status,
                priority=priority,
                due_date=due_date,
                assignee_id=assignee_id,
                assignee_name=None,
                created_by=user.id,
                creator_name=user.full_name,
                created_at=datetime.now(timezone.utc),
                updated_at=datetime.now(timezone.utc),
            )
            self.pbac.authorize(user, "task:complete", candidate)

        seq = self.task_repo.next_task_number(project.id)
        task_key = f"{project.key}-{seq}"
        task = self.task_repo.create(
            project_id=project.id,
            task_key=task_key,
            title=title.strip(),
            description=description.strip(),
            status=status,
            priority=priority,
            due_date=due_date,
            assignee_id=assignee_id,
            created_by=user.id,
        )
        self.activity_repo.log(
            actor_id=user.id,
            action="task:create",
            summary=f"Created {task.task_key}: {task.title}",
            project_id=project.id,
            task_id=task.id,
        )
        if self.notification_repo and task.assignee_id and task.assignee_id != user.id:
            self.notification_repo.create(
                user_id=task.assignee_id,
                actor_id=user.id,
                title=f"Assigned to {task.task_key}",
                message=f"{user.full_name} assigned you to {task.task_key}: {task.title}",
                project_id=project.id,
                task_id=task.id,
            )
        return task

    def update_task(
        self,
        user: UserEntity,
        task_id: str,
        title: Optional[str] = None,
        description: Optional[str] = None,
        status: Optional[TaskStatus] = None,
        priority: Optional[TaskPriority] = None,
        due_date: Optional[date] = None,
        clear_due_date: bool = False,
        assignee_id: Optional[str] = None,
        clear_assignee: bool = False,
    ) -> TaskEntity:
        task = self.task_repo.get_by_id(task_id)
        if task is None:
            raise NotFoundError("Task")
        self.pbac.authorize(user, "task:update", task)

        next_title = title.strip() if title is not None else task.title
        if not next_title:
            raise ValidationAppError("Task title cannot be empty.")
        next_desc = description.strip() if description is not None else task.description
        next_status = status if status is not None else task.status
        next_priority = priority if priority is not None else task.priority
        next_due_date = None if clear_due_date else (due_date if due_date is not None else task.due_date)
        next_assignee = None if clear_assignee else (assignee_id if assignee_id is not None else task.assignee_id)

        if next_assignee and next_assignee not in task.project_member_ids:
            raise ValidationAppError("Assignee must be a member of the project.")

        if next_status == TaskStatus.COMPLETED:
            candidate = TaskEntity(
                id=task.id,
                task_key=task.task_key,
                project_id=task.project_id,
                project_name=task.project_name,
                project_owner_id=task.project_owner_id,
                project_member_ids=task.project_member_ids,
                title=next_title,
                description=next_desc,
                status=next_status,
                priority=next_priority,
                due_date=next_due_date,
                assignee_id=next_assignee,
                assignee_name=task.assignee_name,
                created_by=task.created_by,
                creator_name=task.creator_name,
                created_at=task.created_at,
                updated_at=task.updated_at,
            )
            self.pbac.authorize(user, "task:complete", candidate)

        updated = self.task_repo.update(
            task_id=task.id,
            title=next_title,
            description=next_desc,
            status=next_status,
            priority=next_priority,
            due_date=next_due_date,
            assignee_id=next_assignee,
        )
        action_label = "task:complete" if updated.status == TaskStatus.COMPLETED and task.status != TaskStatus.COMPLETED else "task:update"
        self.activity_repo.log(
            actor_id=user.id,
            action=action_label,
            summary=f"Updated {updated.task_key} ({updated.status.value}, {updated.priority.value})",
            project_id=updated.project_id,
            task_id=updated.id,
        )
        if (
            self.notification_repo
            and updated.assignee_id
            and updated.assignee_id != task.assignee_id
            and updated.assignee_id != user.id
        ):
            self.notification_repo.create(
                user_id=updated.assignee_id,
                actor_id=user.id,
                title=f"Assigned to {updated.task_key}",
                message=f"{user.full_name} assigned you to {updated.task_key}: {updated.title}",
                project_id=updated.project_id,
                task_id=updated.id,
            )
        return updated

    def delete_task(self, user: UserEntity, task_id: str) -> None:
        task = self.task_repo.get_by_id(task_id)
        if task is None:
            raise NotFoundError("Task")
        self.pbac.authorize(user, "task:delete", task)
        self.activity_repo.log(
            actor_id=user.id,
            action="task:delete",
            summary=f"Deleted {task.task_key}: {task.title}",
            project_id=task.project_id,
            task_id=None,
        )
        self.task_repo.delete(task.id)

    def evaluate_permissions(self, user: UserEntity, task: TaskEntity) -> Dict[str, PolicyDecision]:
        actions = ("task:view", "task:update", "task:delete", "task:complete")
        return {action: self.pbac.evaluate(user, action, task) for action in actions}
