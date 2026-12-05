from datetime import date, datetime, timezone
from typing import Dict, List, Optional

from app.authorization.pbac import PBACEngine, PolicyDecision
from app.core.exceptions import AuthorizationError, NotFoundError, ValidationAppError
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

    def _normalize_assignees(
        self,
        project_member_ids: List[str],
        assignee_id: Optional[str] = None,
        assignee_ids: Optional[List[str]] = None,
    ) -> List[str]:
        raw = assignee_ids if assignee_ids is not None else ([assignee_id] if assignee_id else [])
        unique = list(dict.fromkeys(uid for uid in raw if uid))
        for uid in unique:
            if uid not in project_member_ids:
                raise ValidationAppError("All assignees must be members of the project.")
        return unique

    def _notify_assignees(
        self,
        actor: UserEntity,
        task: TaskEntity,
        recipient_ids: List[str],
        remarks: str = "",
    ) -> None:
        if not self.notification_repo:
            return
        note_suffix = f" | Remarks: {remarks}" if remarks else ""
        is_high = task.priority == TaskPriority.HIGH
        title = f"High Priority Assigned: {task.task_key}" if is_high else f"Assigned to {task.task_key}"
        message = (
            f"Urgent task from {actor.full_name}: {task.task_key} ({task.title}){note_suffix}"
            if is_high
            else f"{actor.full_name} assigned you to {task.task_key}: {task.title}{note_suffix}"
        )
        for uid in recipient_ids:
            if uid == actor.id:
                continue
            self.notification_repo.create(
                user_id=uid,
                actor_id=actor.id,
                title=title,
                message=message,
                project_id=task.project_id,
                task_id=task.id,
                priority=task.priority.value,
            )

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
            visible_to_user_id=user.id,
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
            allocated_only=True,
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
        assignee_ids: Optional[List[str]] = None,
    ) -> TaskEntity:
        project = self.project_repo.get_by_id(project_id)
        if project is None:
            raise NotFoundError("Project")
        self.pbac.authorize(user, "task:create", project)

        if not title.strip():
            raise ValidationAppError("Task title is required.")
        resolved_ids = self._normalize_assignees(project.member_ids, assignee_id, assignee_ids)
        primary_id = resolved_ids[0] if resolved_ids else None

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
                assignee_id=primary_id,
                assignee_name=None,
                created_by=user.id,
                creator_name=user.full_name,
                created_at=datetime.now(timezone.utc),
                updated_at=datetime.now(timezone.utc),
                assignee_ids=resolved_ids,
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
            assignee_id=primary_id,
            created_by=user.id,
            assignee_ids=resolved_ids,
        )
        assignee_note = f" (assigned to {task.assignee_name})" if task.assignee_name else ""
        self.activity_repo.log(
            actor_id=user.id,
            action="task:create",
            summary=f"Created {task.task_key}: {task.title}{assignee_note}",
            project_id=project.id,
            task_id=task.id,
        )
        self._notify_assignees(user, task, task.assignee_ids)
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
        assignee_ids: Optional[List[str]] = None,
    ) -> TaskEntity:
        task = self.task_repo.get_by_id(task_id)
        if task is None:
            raise NotFoundError("Task")
        self.pbac.authorize(user, "task:update", task)

        if user.id != task.created_by:
            if priority is not None and priority != task.priority:
                raise AuthorizationError(
                    "Only the task creator can change task priority.",
                    rule_id="PBAC-TASK-03",
                    action="task:update",
                )
            if (
                (title is not None and title.strip() != task.title)
                or (description is not None and description.strip() != task.description)
                or clear_due_date
                or (due_date is not None and due_date != task.due_date)
                or clear_assignee
                or (assignee_ids is not None and set(assignee_ids) != set(task.assignee_ids))
                or (assignee_id is not None and [assignee_id] != task.assignee_ids)
            ):
                raise AuthorizationError(
                    "Assigned members can only start or stop task work. Only the task creator can edit task specification details.",
                    rule_id="PBAC-TASK-03",
                    action="task:update",
                )

        next_title = title.strip() if title is not None else task.title
        if not next_title:
            raise ValidationAppError("Task title cannot be empty.")
        next_desc = description.strip() if description is not None else task.description
        next_status = status if status is not None else task.status
        next_priority = priority if priority is not None else task.priority
        next_due_date = None if clear_due_date else (due_date if due_date is not None else task.due_date)

        if clear_assignee:
            next_assignee_ids: List[str] = []
        elif assignee_ids is not None:
            next_assignee_ids = self._normalize_assignees(task.project_member_ids, None, assignee_ids)
        elif assignee_id is not None:
            next_assignee_ids = self._normalize_assignees(task.project_member_ids, assignee_id, None)
        else:
            next_assignee_ids = list(task.assignee_ids)
        next_primary_id = next_assignee_ids[0] if next_assignee_ids else None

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
                assignee_id=next_primary_id,
                assignee_name=task.assignee_name,
                created_by=task.created_by,
                creator_name=task.creator_name,
                created_at=task.created_at,
                updated_at=task.updated_at,
                assignee_ids=next_assignee_ids,
            )
            self.pbac.authorize(user, "task:complete", candidate)

        updated = self.task_repo.update(
            task_id=task.id,
            title=next_title,
            description=next_desc,
            status=next_status,
            priority=next_priority,
            due_date=next_due_date,
            assignee_id=next_primary_id,
            assignee_ids=next_assignee_ids,
        )
        action_label = "task:complete" if updated.status == TaskStatus.COMPLETED and task.status != TaskStatus.COMPLETED else "task:update"
        status_label = "Yet to Do" if updated.status == TaskStatus.TODO else updated.status.value
        assignee_note = (
            f" -> {updated.assignee_name}"
            if set(updated.assignee_ids) != set(task.assignee_ids) and updated.assignee_name
            else ""
        )
        self.activity_repo.log(
            actor_id=user.id,
            action=action_label,
            summary=f"Updated {updated.task_key} ({status_label}, {updated.priority.value}){assignee_note}",
            project_id=updated.project_id,
            task_id=updated.id,
        )
        added_ids = [uid for uid in updated.assignee_ids if uid not in set(task.assignee_ids)]
        self._notify_assignees(user, updated, added_ids)
        return updated

    def reassign_task(
        self,
        user: UserEntity,
        task_id: str,
        assignee_ids: List[str],
        remarks: str,
        reset_to_todo: bool = False,
    ) -> TaskEntity:
        task = self.task_repo.get_by_id(task_id)
        if task is None:
            raise NotFoundError("Task")
        self.pbac.authorize(user, "task:reassign", task)

        clean_remarks = remarks.strip()
        if len(clean_remarks) < 2:
            raise ValidationAppError("Please enter remarks when reassigning a task.")
        resolved_ids = self._normalize_assignees(task.project_member_ids, None, assignee_ids)
        if not resolved_ids:
            raise ValidationAppError("Select at least one project member to reassign this task.")
        next_status = TaskStatus.TODO if reset_to_todo else task.status

        updated = self.task_repo.update(
            task_id=task.id,
            title=task.title,
            description=task.description,
            status=next_status,
            priority=task.priority,
            due_date=task.due_date,
            assignee_id=resolved_ids[0],
            assignee_ids=resolved_ids,
            reassignment_remarks=clean_remarks,
        )
        target_names = updated.assignee_name or "selected members"
        self.activity_repo.log(
            actor_id=user.id,
            action="task:reassign",
            summary=f"Reassigned {updated.task_key} to {target_names} | Remarks: {clean_remarks}",
            project_id=updated.project_id,
            task_id=updated.id,
        )
        self._notify_assignees(user, updated, updated.assignee_ids, remarks=clean_remarks)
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
        actions = ("task:view", "task:update", "task:delete", "task:complete", "task:reassign")
        return {action: self.pbac.evaluate(user, action, task) for action in actions}
