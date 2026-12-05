import re
from typing import Dict, List, Optional

from app.authorization.pbac import PBACEngine, PolicyDecision
from app.core.exceptions import ConflictError, NotFoundError, ValidationAppError
from app.domain.entities import ProjectEntity, ProjectStatus, UserEntity
from app.domain.repositories import ActivityRepository, ProjectRepository, UserRepository


class ProjectService:
    def __init__(
        self,
        project_repo: ProjectRepository,
        user_repo: UserRepository,
        activity_repo: ActivityRepository,
        pbac: PBACEngine,
    ) -> None:
        self.project_repo = project_repo
        self.user_repo = user_repo
        self.activity_repo = activity_repo
        self.pbac = pbac

    def list_projects(self, user: UserEntity, search: Optional[str] = None) -> List[ProjectEntity]:
        projects = self.project_repo.list_for_user(user_id=user.id, search=search, allocated_only=True)
        return [p for p in projects if self.pbac.evaluate(user, "project:view", p).allowed]

    def get_project(self, user: UserEntity, project_id: str) -> ProjectEntity:
        project = self.project_repo.get_by_id(project_id)
        if project is None:
            raise NotFoundError("Project")
        self.pbac.authorize(user, "project:view", project)
        return project

    def create_project(self, user: UserEntity, key: str, name: str, description: str = "") -> ProjectEntity:
        normalized_key = re.sub(r"[^A-Za-z0-9]", "", key).upper()
        if len(normalized_key) < 2 or len(normalized_key) > 10:
            raise ValidationAppError("Project key must be 2 to 10 alphanumeric characters.")
        if not name.strip():
            raise ValidationAppError("Project name is required.")
        if self.project_repo.key_exists(normalized_key):
            raise ConflictError(f"Project key '{normalized_key}' is already in use.")

        project = self.project_repo.create(
            key=normalized_key,
            name=name.strip(),
            description=description.strip(),
            owner_id=user.id,
        )
        self.activity_repo.log(
            actor_id=user.id,
            action="project:create",
            summary=f"Created project {project.key} ({project.name})",
            project_id=project.id,
        )
        return project

    def update_project(
        self,
        user: UserEntity,
        project_id: str,
        name: Optional[str] = None,
        description: Optional[str] = None,
        status: Optional[ProjectStatus] = None,
    ) -> ProjectEntity:
        project = self.project_repo.get_by_id(project_id)
        if project is None:
            raise NotFoundError("Project")
        self.pbac.authorize(user, "project:update", project)

        next_name = name.strip() if name is not None else project.name
        if not next_name:
            raise ValidationAppError("Project name cannot be empty.")
        next_desc = description.strip() if description is not None else project.description
        next_status = status.value if status is not None else project.status.value

        updated = self.project_repo.update(
            project_id=project.id,
            name=next_name,
            description=next_desc,
            status=next_status,
        )
        self.activity_repo.log(
            actor_id=user.id,
            action="project:update",
            summary=f"Updated project {updated.key} ({updated.status.value})",
            project_id=updated.id,
        )
        return updated

    def delete_project(self, user: UserEntity, project_id: str) -> None:
        project = self.project_repo.get_by_id(project_id)
        if project is None:
            raise NotFoundError("Project")
        self.pbac.authorize(user, "project:delete", project)
        self.project_repo.delete(project.id)

    def add_member(self, user: UserEntity, project_id: str, member_email: str) -> ProjectEntity:
        project = self.project_repo.get_by_id(project_id)
        if project is None:
            raise NotFoundError("Project")
        self.pbac.authorize(user, "project:manage_members", project)

        target_user = self.user_repo.get_by_email(member_email)
        if target_user is None:
            raise NotFoundError("User with that email")
        if target_user.id in project.member_ids:
            raise ConflictError(f"{target_user.full_name} is already a member of this project.")

        updated = self.project_repo.add_member(project.id, target_user.id)
        self.activity_repo.log(
            actor_id=user.id,
            action="project:add_member",
            summary=f"Added {target_user.full_name} to {updated.key}",
            project_id=updated.id,
        )
        return updated

    def remove_member(self, user: UserEntity, project_id: str, member_user_id: str) -> ProjectEntity:
        project = self.project_repo.get_by_id(project_id)
        if project is None:
            raise NotFoundError("Project")
        self.pbac.authorize(user, "project:manage_members", project)

        if member_user_id == project.owner_id:
            raise ValidationAppError("The project owner cannot be removed from the project.")
        if member_user_id not in project.member_ids:
            raise NotFoundError("Project member")

        target_user = self.user_repo.get_by_id(member_user_id)
        updated = self.project_repo.remove_member(project.id, member_user_id)
        label = target_user.full_name if target_user else member_user_id
        self.activity_repo.log(
            actor_id=user.id,
            action="project:remove_member",
            summary=f"Removed {label} from {updated.key}",
            project_id=updated.id,
        )
        return updated

    def evaluate_permissions(self, user: UserEntity, project: ProjectEntity) -> Dict[str, PolicyDecision]:
        actions = ("project:view", "project:update", "project:delete", "project:manage_members", "task:create")
        return {action: self.pbac.evaluate(user, action, project) for action in actions}
