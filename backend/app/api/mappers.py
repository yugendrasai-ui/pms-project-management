from app.api.schemas import (
    ActivityOut,
    MemberOut,
    PolicyDecisionOut,
    ProjectOut,
    TaskAssigneeOut,
    TaskOut,
    UserOut,
)
from app.application.project_service import ProjectService
from app.application.task_service import TaskService
from app.domain.entities import ActivityEntity, ProjectEntity, TaskEntity, UserEntity


def to_user_out(user: UserEntity) -> UserOut:
    return UserOut(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        created_at=user.created_at,
    )


def to_project_out(
    project: ProjectEntity,
    current_user: UserEntity,
    project_service: ProjectService,
) -> ProjectOut:
    decisions = project_service.evaluate_permissions(current_user, project)
    return ProjectOut(
        id=project.id,
        key=project.key,
        name=project.name,
        description=project.description,
        status=project.status,
        owner_id=project.owner_id,
        created_at=project.created_at,
        updated_at=project.updated_at,
        member_ids=project.member_ids,
        members=[
            MemberOut(
                user_id=m.user_id,
                full_name=m.full_name,
                email=m.email,
                joined_at=m.joined_at,
            )
            for m in project.members
        ],
        task_count=project.task_count,
        completed_task_count=project.completed_task_count,
        permissions={
            action: PolicyDecisionOut(
                allowed=dec.allowed,
                action=dec.action,
                rule_id=dec.rule_id,
                reason=dec.reason,
            )
            for action, dec in decisions.items()
        },
    )


def to_task_out(
    task: TaskEntity,
    current_user: UserEntity,
    task_service: TaskService,
) -> TaskOut:
    decisions = task_service.evaluate_permissions(current_user, task)
    return TaskOut(
        id=task.id,
        task_key=task.task_key,
        project_id=task.project_id,
        project_name=task.project_name,
        project_owner_id=task.project_owner_id,
        title=task.title,
        description=task.description,
        status=task.status,
        priority=task.priority,
        due_date=task.due_date,
        assignee_id=task.assignee_id,
        assignee_name=task.assignee_name,
        assignee_ids=task.assignee_ids,
        assignees=[
            TaskAssigneeOut(
                user_id=a.user_id,
                full_name=a.full_name,
                email=a.email,
            )
            for a in task.assignees
        ],
        reassignment_remarks=task.reassignment_remarks,
        created_by=task.created_by,
        creator_name=task.creator_name,
        has_assignee=task.has_assignee,
        has_required_info=task.has_required_info,
        created_at=task.created_at,
        updated_at=task.updated_at,
        permissions={
            action: PolicyDecisionOut(
                allowed=dec.allowed,
                action=dec.action,
                rule_id=dec.rule_id,
                reason=dec.reason,
            )
            for action, dec in decisions.items()
        },
    )


def to_activity_out(activity: ActivityEntity) -> ActivityOut:
    return ActivityOut(
        id=activity.id,
        project_id=activity.project_id,
        task_id=activity.task_id,
        actor_id=activity.actor_id,
        actor_name=activity.actor_name,
        action=activity.action,
        summary=activity.summary,
        created_at=activity.created_at,
    )
