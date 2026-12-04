from typing import List, Optional

from fastapi import APIRouter, Depends, Query, status

from app.api.deps import get_current_user, get_project_service
from app.api.mappers import to_project_out
from app.api.schemas import (
    ApiResponse,
    ProjectAddMemberRequest,
    ProjectCreateRequest,
    ProjectOut,
    ProjectUpdateRequest,
)
from app.application.project_service import ProjectService
from app.domain.entities import UserEntity

router = APIRouter(prefix="/projects", tags=["Projects"])


@router.get("", response_model=ApiResponse[List[ProjectOut]])
def list_projects(
    search: Optional[str] = Query(default=None, max_length=120),
    current_user: UserEntity = Depends(get_current_user),
    project_service: ProjectService = Depends(get_project_service),
) -> ApiResponse[List[ProjectOut]]:
    projects = project_service.list_projects(user=current_user, search=search)
    return ApiResponse(data=[to_project_out(p, current_user, project_service) for p in projects])


@router.post("", response_model=ApiResponse[ProjectOut], status_code=status.HTTP_201_CREATED)
def create_project(
    payload: ProjectCreateRequest,
    current_user: UserEntity = Depends(get_current_user),
    project_service: ProjectService = Depends(get_project_service),
) -> ApiResponse[ProjectOut]:
    project = project_service.create_project(
        user=current_user,
        key=payload.key,
        name=payload.name,
        description=payload.description,
    )
    return ApiResponse(
        data=to_project_out(project, current_user, project_service),
        message="Project created",
    )


@router.get("/{project_id}", response_model=ApiResponse[ProjectOut])
def get_project(
    project_id: str,
    current_user: UserEntity = Depends(get_current_user),
    project_service: ProjectService = Depends(get_project_service),
) -> ApiResponse[ProjectOut]:
    project = project_service.get_project(user=current_user, project_id=project_id)
    return ApiResponse(data=to_project_out(project, current_user, project_service))


@router.patch("/{project_id}", response_model=ApiResponse[ProjectOut])
def update_project(
    project_id: str,
    payload: ProjectUpdateRequest,
    current_user: UserEntity = Depends(get_current_user),
    project_service: ProjectService = Depends(get_project_service),
) -> ApiResponse[ProjectOut]:
    project = project_service.update_project(
        user=current_user,
        project_id=project_id,
        name=payload.name,
        description=payload.description,
        status=payload.status,
    )
    return ApiResponse(
        data=to_project_out(project, current_user, project_service),
        message="Project updated",
    )


@router.delete("/{project_id}", response_model=ApiResponse[dict])
def delete_project(
    project_id: str,
    current_user: UserEntity = Depends(get_current_user),
    project_service: ProjectService = Depends(get_project_service),
) -> ApiResponse[dict]:
    project_service.delete_project(user=current_user, project_id=project_id)
    return ApiResponse(data={"deleted": True, "project_id": project_id}, message="Project deleted")


@router.post("/{project_id}/members", response_model=ApiResponse[ProjectOut])
def add_project_member(
    project_id: str,
    payload: ProjectAddMemberRequest,
    current_user: UserEntity = Depends(get_current_user),
    project_service: ProjectService = Depends(get_project_service),
) -> ApiResponse[ProjectOut]:
    project = project_service.add_member(
        user=current_user,
        project_id=project_id,
        member_email=payload.email,
    )
    return ApiResponse(
        data=to_project_out(project, current_user, project_service),
        message="Member added to project",
    )


@router.delete("/{project_id}/members/{member_user_id}", response_model=ApiResponse[ProjectOut])
def remove_project_member(
    project_id: str,
    member_user_id: str,
    current_user: UserEntity = Depends(get_current_user),
    project_service: ProjectService = Depends(get_project_service),
) -> ApiResponse[ProjectOut]:
    project = project_service.remove_member(
        user=current_user,
        project_id=project_id,
        member_user_id=member_user_id,
    )
    return ApiResponse(
        data=to_project_out(project, current_user, project_service),
        message="Member removed from project",
    )
