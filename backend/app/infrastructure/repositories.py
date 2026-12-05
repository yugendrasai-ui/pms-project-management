import math
from datetime import datetime, timezone
from typing import List, Optional, Tuple

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.domain.entities import (
    ActivityEntity,
    MemberSummary,
    NotificationEntity,
    PaginatedResult,
    ProjectEntity,
    ProjectStatus,
    TaskAssigneeSummary,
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
    TokenRepository,
    UserRepository,
)
from app.infrastructure.models import (
    ActivityLogModel,
    NotificationModel,
    ProjectMembershipModel,
    ProjectModel,
    RefreshTokenModel,
    RevokedTokenModel,
    TaskAssigneeModel,
    TaskModel,
    UserModel,
)


def _ensure_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def _to_user_entity(model: UserModel) -> UserEntity:
    return UserEntity(
        id=model.id,
        email=model.email,
        full_name=model.full_name,
        password_hash=model.password_hash,
        is_active=model.is_active,
        created_at=_ensure_utc(model.created_at),
    )


def _to_project_entity(model: ProjectModel) -> ProjectEntity:
    members: List[MemberSummary] = []
    member_ids: List[str] = []
    for m in model.memberships:
        member_ids.append(m.user_id)
        members.append(
            MemberSummary(
                user_id=m.user_id,
                full_name=m.user.full_name,
                email=m.user.email,
                joined_at=_ensure_utc(m.joined_at),
            )
        )
    task_count = len(model.tasks)
    completed_count = sum(1 for t in model.tasks if t.status == TaskStatus.COMPLETED.value)
    return ProjectEntity(
        id=model.id,
        key=model.key,
        name=model.name,
        description=model.description,
        status=ProjectStatus(model.status),
        owner_id=model.owner_id,
        created_at=_ensure_utc(model.created_at),
        updated_at=_ensure_utc(model.updated_at),
        member_ids=member_ids,
        members=members,
        task_count=task_count,
        completed_task_count=completed_count,
    )


def _to_task_entity(model: TaskModel) -> TaskEntity:
    member_ids = [m.user_id for m in model.project.memberships]
    assignees: List[TaskAssigneeSummary] = []
    seen_ids = set()
    for link in model.assignees_rel:
        if link.user_id not in seen_ids and link.user is not None:
            seen_ids.add(link.user_id)
            assignees.append(
                TaskAssigneeSummary(
                    user_id=link.user_id,
                    full_name=link.user.full_name,
                    email=link.user.email,
                )
            )
    if not assignees and model.assignee_id and model.assignee is not None:
        assignees.append(
            TaskAssigneeSummary(
                user_id=model.assignee_id,
                full_name=model.assignee.full_name,
                email=model.assignee.email,
            )
        )
    assignee_ids = [a.user_id for a in assignees]
    primary_id = assignee_ids[0] if assignee_ids else model.assignee_id
    primary_name = (
        ", ".join(a.full_name for a in assignees)
        if assignees
        else (model.assignee.full_name if model.assignee else None)
    )
    return TaskEntity(
        id=model.id,
        task_key=model.task_key,
        project_id=model.project_id,
        project_name=model.project.name,
        project_owner_id=model.project.owner_id,
        project_member_ids=member_ids,
        title=model.title,
        description=model.description,
        status=TaskStatus(model.status),
        priority=TaskPriority(model.priority),
        due_date=model.due_date,
        assignee_id=primary_id,
        assignee_name=primary_name,
        created_by=model.created_by,
        creator_name=model.creator.full_name,
        created_at=_ensure_utc(model.created_at),
        updated_at=_ensure_utc(model.updated_at),
        assignee_ids=assignee_ids,
        assignees=assignees,
        reassignment_remarks=model.reassignment_remarks or "",
    )


class SQLAlchemyUserRepository(UserRepository):
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_by_id(self, user_id: str) -> Optional[UserEntity]:
        row = self.db.get(UserModel, user_id)
        return _to_user_entity(row) if row else None

    def get_by_email(self, email: str) -> Optional[UserEntity]:
        stmt = select(UserModel).where(func.lower(UserModel.email) == email.strip().lower())
        row = self.db.scalar(stmt)
        return _to_user_entity(row) if row else None

    def create(self, email: str, full_name: str, password_hash: str) -> UserEntity:
        model = UserModel(email=email.strip().lower(), full_name=full_name.strip(), password_hash=password_hash)
        self.db.add(model)
        self.db.commit()
        self.db.refresh(model)
        return _to_user_entity(model)

    def list_all(self, query: Optional[str] = None) -> List[UserEntity]:
        stmt = select(UserModel).where(UserModel.is_active.is_(True)).order_by(UserModel.full_name.asc())
        if query and query.strip():
            term = f"%{query.strip().lower()}%"
            stmt = stmt.where(
                or_(
                    func.lower(UserModel.full_name).like(term),
                    func.lower(UserModel.email).like(term),
                )
            )
        rows = self.db.scalars(stmt).all()
        return [_to_user_entity(r) for r in rows]

    def delete(self, user_id: str) -> None:
        owned_project_ids = list(
            self.db.scalars(select(ProjectModel.id).where(ProjectModel.owner_id == user_id)).all()
        )
        for pid in owned_project_ids:
            proj = self.db.get(ProjectModel, pid)
            if proj is not None:
                self.db.delete(proj)
        self.db.flush()

        for notif in self.db.scalars(
            select(NotificationModel).where(
                or_(NotificationModel.user_id == user_id, NotificationModel.actor_id == user_id)
            )
        ).all():
            self.db.delete(notif)

        for act in self.db.scalars(select(ActivityLogModel).where(ActivityLogModel.actor_id == user_id)).all():
            self.db.delete(act)

        for link in self.db.scalars(select(TaskAssigneeModel).where(TaskAssigneeModel.user_id == user_id)).all():
            self.db.delete(link)

        for mem in self.db.scalars(
            select(ProjectMembershipModel).where(ProjectMembershipModel.user_id == user_id)
        ).all():
            self.db.delete(mem)

        for tok in self.db.scalars(select(RefreshTokenModel).where(RefreshTokenModel.user_id == user_id)).all():
            self.db.delete(tok)

        for assigned_task in self.db.scalars(select(TaskModel).where(TaskModel.assignee_id == user_id)).all():
            assigned_task.assignee_id = None

        for created_task in self.db.scalars(select(TaskModel).where(TaskModel.created_by == user_id)).all():
            self.db.delete(created_task)

        user_row = self.db.get(UserModel, user_id)
        if user_row is not None:
            self.db.delete(user_row)
        self.db.commit()


class SQLAlchemyTokenRepository(TokenRepository):
    def __init__(self, db: Session) -> None:
        self.db = db

    def store_refresh_token(self, user_id: str, token_hash: str, expires_at: datetime) -> None:
        row = RefreshTokenModel(user_id=user_id, token_hash=token_hash, expires_at=expires_at)
        self.db.add(row)
        self.db.commit()

    def get_valid_refresh_token(self, token_hash: str) -> Optional[Tuple[str, str]]:
        now = datetime.now(timezone.utc)
        stmt = select(RefreshTokenModel).where(
            RefreshTokenModel.token_hash == token_hash,
            RefreshTokenModel.revoked_at.is_(None),
        )
        row = self.db.scalar(stmt)
        if not row:
            return None
        if _ensure_utc(row.expires_at) <= now:
            return None
        return (row.id, row.user_id)

    def revoke_refresh_token(self, token_hash: str) -> None:
        stmt = select(RefreshTokenModel).where(
            RefreshTokenModel.token_hash == token_hash,
            RefreshTokenModel.revoked_at.is_(None),
        )
        row = self.db.scalar(stmt)
        if row:
            row.revoked_at = datetime.now(timezone.utc)
            self.db.commit()

    def revoke_all_user_refresh_tokens(self, user_id: str) -> None:
        stmt = select(RefreshTokenModel).where(
            RefreshTokenModel.user_id == user_id,
            RefreshTokenModel.revoked_at.is_(None),
        )
        now = datetime.now(timezone.utc)
        for row in self.db.scalars(stmt).all():
            row.revoked_at = now
        self.db.commit()

    def revoke_access_jti(self, jti: str, expires_at: datetime) -> None:
        existing = self.db.get(RevokedTokenModel, jti)
        if existing is None:
            self.db.add(RevokedTokenModel(jti=jti, expires_at=expires_at))
            self.db.commit()

    def is_access_jti_revoked(self, jti: str) -> bool:
        return self.db.get(RevokedTokenModel, jti) is not None


class SQLAlchemyProjectRepository(ProjectRepository):
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_by_id(self, project_id: str) -> Optional[ProjectEntity]:
        row = self.db.get(ProjectModel, project_id)
        return _to_project_entity(row) if row else None

    def list_for_user(
        self,
        user_id: str,
        search: Optional[str] = None,
        allocated_only: bool = False,
    ) -> List[ProjectEntity]:
        stmt = (
            select(ProjectModel)
            .join(ProjectMembershipModel, ProjectMembershipModel.project_id == ProjectModel.id)
            .where(ProjectMembershipModel.user_id == user_id)
            .order_by(ProjectModel.updated_at.desc())
            .distinct()
        )
        if allocated_only:
            stmt = stmt.where(
                or_(
                    ProjectModel.owner_id == user_id,
                    ProjectModel.tasks.any(
                        or_(
                            TaskModel.created_by == user_id,
                            TaskModel.assignee_id == user_id,
                            TaskModel.assignees_rel.any(TaskAssigneeModel.user_id == user_id),
                        )
                    ),
                )
            )
        if search and search.strip():
            term = f"%{search.strip().lower()}%"
            stmt = stmt.where(
                or_(
                    func.lower(ProjectModel.name).like(term),
                    func.lower(ProjectModel.key).like(term),
                    func.lower(ProjectModel.description).like(term),
                )
            )
        rows = self.db.scalars(stmt).all()
        return [_to_project_entity(r) for r in rows]

    def create(self, key: str, name: str, description: str, owner_id: str) -> ProjectEntity:
        project = ProjectModel(
            key=key.strip().upper(),
            name=name.strip(),
            description=description.strip(),
            status=ProjectStatus.ACTIVE.value,
            owner_id=owner_id,
            next_task_seq=1,
        )
        self.db.add(project)
        self.db.flush()
        membership = ProjectMembershipModel(project_id=project.id, user_id=owner_id)
        self.db.add(membership)
        self.db.commit()
        self.db.expire_all()
        reloaded = self.db.get(ProjectModel, project.id)
        return _to_project_entity(reloaded)

    def update(self, project_id: str, name: str, description: str, status: str) -> ProjectEntity:
        project = self.db.get(ProjectModel, project_id)
        project.name = name.strip()
        project.description = description.strip()
        project.status = status
        project.updated_at = datetime.now(timezone.utc)
        self.db.commit()
        self.db.expire_all()
        reloaded = self.db.get(ProjectModel, project_id)
        return _to_project_entity(reloaded)

    def delete(self, project_id: str) -> None:
        project = self.db.get(ProjectModel, project_id)
        if project:
            self.db.delete(project)
            self.db.commit()

    def add_member(self, project_id: str, user_id: str) -> ProjectEntity:
        existing = self.db.scalar(
            select(ProjectMembershipModel).where(
                ProjectMembershipModel.project_id == project_id,
                ProjectMembershipModel.user_id == user_id,
            )
        )
        if existing is None:
            self.db.add(ProjectMembershipModel(project_id=project_id, user_id=user_id))
            self.db.commit()
        self.db.expire_all()
        reloaded = self.db.get(ProjectModel, project_id)
        return _to_project_entity(reloaded)

    def remove_member(self, project_id: str, user_id: str) -> ProjectEntity:
        existing = self.db.scalar(
            select(ProjectMembershipModel).where(
                ProjectMembershipModel.project_id == project_id,
                ProjectMembershipModel.user_id == user_id,
            )
        )
        if existing is not None:
            self.db.delete(existing)
            self.db.commit()
        self.db.expire_all()
        reloaded = self.db.get(ProjectModel, project_id)
        return _to_project_entity(reloaded)

    def key_exists(self, key: str) -> bool:
        stmt = select(ProjectModel.id).where(func.upper(ProjectModel.key) == key.strip().upper())
        return self.db.scalar(stmt) is not None


class SQLAlchemyTaskRepository(TaskRepository):
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_by_id(self, task_id: str) -> Optional[TaskEntity]:
        row = self.db.get(TaskModel, task_id)
        return _to_task_entity(row) if row else None

    def _apply_filters(
        self,
        stmt,
        search: Optional[str],
        status: Optional[TaskStatus],
        priority: Optional[TaskPriority],
    ):
        if search and search.strip():
            term = f"%{search.strip().lower()}%"
            stmt = stmt.where(
                or_(
                    func.lower(TaskModel.title).like(term),
                    func.lower(TaskModel.description).like(term),
                    func.lower(TaskModel.task_key).like(term),
                )
            )
        if status is not None:
            stmt = stmt.where(TaskModel.status == status.value)
        if priority is not None:
            stmt = stmt.where(TaskModel.priority == priority.value)
        return stmt

    def list_for_project(
        self,
        project_id: str,
        search: Optional[str] = None,
        status: Optional[TaskStatus] = None,
        priority: Optional[TaskPriority] = None,
        page: int = 1,
        page_size: int = 10,
        visible_to_user_id: Optional[str] = None,
    ) -> PaginatedResult[TaskEntity]:
        base = select(TaskModel).where(TaskModel.project_id == project_id)
        if visible_to_user_id is not None:
            project = self.db.get(ProjectModel, project_id)
            if project is not None and project.owner_id != visible_to_user_id:
                base = base.where(
                    or_(
                        TaskModel.created_by == visible_to_user_id,
                        TaskModel.assignee_id == visible_to_user_id,
                        TaskModel.assignees_rel.any(TaskAssigneeModel.user_id == visible_to_user_id),
                    )
                )
        filtered = self._apply_filters(base, search, status, priority)
        total = self.db.scalar(select(func.count()).select_from(filtered.subquery())) or 0
        total_pages = max(1, math.ceil(total / page_size))
        offset = (page - 1) * page_size
        rows = self.db.scalars(
            filtered.order_by(TaskModel.updated_at.desc()).offset(offset).limit(page_size)
        ).all()
        return PaginatedResult(
            items=[_to_task_entity(r) for r in rows],
            total=total,
            page=page,
            page_size=page_size,
            total_pages=total_pages,
        )

    def list_for_user_projects(
        self,
        user_id: str,
        search: Optional[str] = None,
        status: Optional[TaskStatus] = None,
        priority: Optional[TaskPriority] = None,
        page: int = 1,
        page_size: int = 10,
        allocated_only: bool = True,
    ) -> PaginatedResult[TaskEntity]:
        base = (
            select(TaskModel)
            .join(ProjectModel, ProjectModel.id == TaskModel.project_id)
            .join(ProjectMembershipModel, ProjectMembershipModel.project_id == TaskModel.project_id)
            .where(ProjectMembershipModel.user_id == user_id)
        )
        if allocated_only:
            base = base.where(
                or_(
                    ProjectModel.owner_id == user_id,
                    TaskModel.created_by == user_id,
                    TaskModel.assignee_id == user_id,
                    TaskModel.assignees_rel.any(TaskAssigneeModel.user_id == user_id),
                )
            )
        filtered = self._apply_filters(base, search, status, priority)
        total = self.db.scalar(select(func.count()).select_from(filtered.subquery())) or 0
        total_pages = max(1, math.ceil(total / page_size))
        offset = (page - 1) * page_size
        rows = self.db.scalars(
            filtered.order_by(TaskModel.updated_at.desc()).offset(offset).limit(page_size)
        ).all()
        return PaginatedResult(
            items=[_to_task_entity(r) for r in rows],
            total=total,
            page=page,
            page_size=page_size,
            total_pages=total_pages,
        )

    def next_task_number(self, project_id: str) -> int:
        project = self.db.get(ProjectModel, project_id)
        seq = project.next_task_seq
        project.next_task_seq = seq + 1
        self.db.flush()
        return seq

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
    ) -> TaskEntity:
        raw_ids = assignee_ids if assignee_ids is not None else ([assignee_id] if assignee_id else [])
        unique_ids = list(dict.fromkeys(uid for uid in raw_ids if uid))
        primary_id = unique_ids[0] if unique_ids else None
        model = TaskModel(
            project_id=project_id,
            task_key=task_key,
            title=title.strip(),
            description=description.strip(),
            status=status.value,
            priority=priority.value,
            due_date=due_date,
            assignee_id=primary_id,
            created_by=created_by,
        )
        self.db.add(model)
        self.db.flush()
        for uid in unique_ids:
            self.db.add(TaskAssigneeModel(task_id=model.id, user_id=uid))
        self.db.commit()
        self.db.expire_all()
        reloaded = self.db.get(TaskModel, model.id)
        return _to_task_entity(reloaded)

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
    ) -> TaskEntity:
        model = self.db.get(TaskModel, task_id)
        model.title = title.strip()
        model.description = description.strip()
        model.status = status.value
        model.priority = priority.value
        model.due_date = due_date
        if assignee_ids is not None:
            unique_ids = list(dict.fromkeys(uid for uid in assignee_ids if uid))
        elif assignee_id:
            unique_ids = [assignee_id]
        else:
            unique_ids = []
        model.assignee_id = unique_ids[0] if unique_ids else None
        if reassignment_remarks is not None:
            model.reassignment_remarks = reassignment_remarks.strip()
        model.assignees_rel.clear()
        self.db.flush()
        for uid in unique_ids:
            model.assignees_rel.append(TaskAssigneeModel(task_id=model.id, user_id=uid))
        model.updated_at = datetime.now(timezone.utc)
        self.db.commit()
        self.db.expire_all()
        reloaded = self.db.get(TaskModel, task_id)
        return _to_task_entity(reloaded)

    def delete(self, task_id: str) -> None:
        model = self.db.get(TaskModel, task_id)
        if model:
            self.db.delete(model)
            self.db.commit()


def _to_activity_entity(row: ActivityLogModel) -> ActivityEntity:
    return ActivityEntity(
        id=row.id,
        project_id=row.project_id,
        task_id=row.task_id,
        actor_id=row.actor_id,
        actor_name=row.actor.full_name,
        action=row.action,
        summary=row.summary,
        created_at=_ensure_utc(row.created_at),
    )


class SQLAlchemyActivityRepository(ActivityRepository):
    def __init__(self, db: Session) -> None:
        self.db = db

    def log(
        self,
        actor_id: str,
        action: str,
        summary: str,
        project_id: Optional[str] = None,
        task_id: Optional[str] = None,
    ) -> ActivityEntity:
        row = ActivityLogModel(
            actor_id=actor_id,
            action=action,
            summary=summary,
            project_id=project_id,
            task_id=task_id,
        )
        self.db.add(row)
        self.db.commit()
        self.db.expire_all()
        reloaded = self.db.get(ActivityLogModel, row.id)
        return _to_activity_entity(reloaded)

    def list_for_user_projects(self, user_id: str, limit: int = 15) -> List[ActivityEntity]:
        stmt = (
            select(ActivityLogModel)
            .join(ProjectMembershipModel, ProjectMembershipModel.project_id == ActivityLogModel.project_id)
            .where(ProjectMembershipModel.user_id == user_id)
            .order_by(ActivityLogModel.created_at.desc())
            .limit(limit)
        )
        rows = self.db.scalars(stmt).all()
        return [_to_activity_entity(r) for r in rows]

    def list_workspace_recent(self, limit: int = 25) -> List[ActivityEntity]:
        stmt = select(ActivityLogModel).order_by(ActivityLogModel.created_at.desc()).limit(limit)
        rows = self.db.scalars(stmt).all()
        return [_to_activity_entity(r) for r in rows]

    def list_for_task(self, task_id: str, limit: int = 30) -> List[ActivityEntity]:
        stmt = (
            select(ActivityLogModel)
            .where(ActivityLogModel.task_id == task_id)
            .order_by(ActivityLogModel.created_at.desc())
            .limit(limit)
        )
        rows = self.db.scalars(stmt).all()
        return [_to_activity_entity(r) for r in rows]


def _to_notification_entity(row: NotificationModel) -> NotificationEntity:
    return NotificationEntity(
        id=row.id,
        user_id=row.user_id,
        actor_id=row.actor_id,
        actor_name=row.actor.full_name,
        project_id=row.project_id,
        task_id=row.task_id,
        title=row.title,
        message=row.message,
        is_read=row.is_read,
        created_at=_ensure_utc(row.created_at),
        priority=row.priority or "Medium",
    )


class SQLAlchemyNotificationRepository(NotificationRepository):
    def __init__(self, db: Session) -> None:
        self.db = db

    def create(
        self,
        user_id: str,
        actor_id: str,
        title: str,
        message: str,
        project_id: Optional[str] = None,
        task_id: Optional[str] = None,
        priority: str = "Medium",
    ) -> NotificationEntity:
        row = NotificationModel(
            user_id=user_id,
            actor_id=actor_id,
            title=title,
            message=message,
            priority=priority,
            project_id=project_id,
            task_id=task_id,
        )
        self.db.add(row)
        self.db.commit()
        self.db.expire_all()
        reloaded = self.db.get(NotificationModel, row.id)
        return _to_notification_entity(reloaded)

    def list_for_user(self, user_id: str, limit: int = 25) -> List[NotificationEntity]:
        stmt = (
            select(NotificationModel)
            .where(NotificationModel.user_id == user_id)
            .order_by(NotificationModel.created_at.desc())
            .limit(limit)
        )
        rows = self.db.scalars(stmt).all()
        return [_to_notification_entity(r) for r in rows]

    def count_unread(self, user_id: str) -> int:
        stmt = select(func.count()).select_from(NotificationModel).where(
            NotificationModel.user_id == user_id,
            NotificationModel.is_read.is_(False),
        )
        return self.db.scalar(stmt) or 0

    def mark_read(self, notification_id: str, user_id: str) -> Optional[NotificationEntity]:
        row = self.db.get(NotificationModel, notification_id)
        if row is None or row.user_id != user_id:
            return None
        row.is_read = True
        self.db.commit()
        self.db.expire_all()
        reloaded = self.db.get(NotificationModel, notification_id)
        return _to_notification_entity(reloaded)

    def mark_all_read(self, user_id: str) -> int:
        stmt = select(NotificationModel).where(
            NotificationModel.user_id == user_id,
            NotificationModel.is_read.is_(False),
        )
        rows = self.db.scalars(stmt).all()
        for row in rows:
            row.is_read = True
        self.db.commit()
        return len(rows)
