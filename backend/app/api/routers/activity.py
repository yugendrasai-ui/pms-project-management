from typing import List

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.api.mappers import to_activity_out
from app.api.schemas import ActivityOut, ApiResponse
from app.domain.entities import UserEntity
from app.infrastructure.database import get_db
from app.infrastructure.repositories import SQLAlchemyActivityRepository

router = APIRouter(prefix="/activity", tags=["Activity"])


@router.get("", response_model=ApiResponse[List[ActivityOut]])
def list_workspace_activity(
    limit: int = Query(default=25, ge=1, le=50),
    _current_user: UserEntity = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ApiResponse[List[ActivityOut]]:
    entries = SQLAlchemyActivityRepository(db).list_workspace_recent(limit=limit)
    return ApiResponse(data=[to_activity_out(item) for item in entries])
