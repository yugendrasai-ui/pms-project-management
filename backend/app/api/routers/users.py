from typing import List, Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.api.mappers import to_user_out
from app.api.schemas import ApiResponse, UserOut
from app.domain.entities import UserEntity
from app.infrastructure.database import get_db
from app.infrastructure.repositories import SQLAlchemyUserRepository

router = APIRouter(prefix="/users", tags=["Users"])


@router.get("", response_model=ApiResponse[List[UserOut]])
def search_users(
    q: Optional[str] = Query(default=None, max_length=120),
    _current_user: UserEntity = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ApiResponse[List[UserOut]]:
    users = SQLAlchemyUserRepository(db).list_all(query=q)
    return ApiResponse(data=[to_user_out(u) for u in users])
