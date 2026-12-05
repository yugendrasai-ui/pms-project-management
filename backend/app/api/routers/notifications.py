from fastapi import APIRouter, Depends

from app.api.deps import get_current_user, get_notification_service
from app.api.schemas import ApiResponse, NotificationFeedOut, NotificationOut
from app.application.notification_service import NotificationService
from app.domain.entities import NotificationEntity, UserEntity

router = APIRouter(prefix="/notifications", tags=["Notifications"])


def _to_out(item: NotificationEntity) -> NotificationOut:
    return NotificationOut(
        id=item.id,
        user_id=item.user_id,
        actor_id=item.actor_id,
        actor_name=item.actor_name,
        project_id=item.project_id,
        task_id=item.task_id,
        title=item.title,
        message=item.message,
        priority=item.priority,
        is_read=item.is_read,
        created_at=item.created_at,
    )


@router.get("", response_model=ApiResponse[NotificationFeedOut])
def list_notifications(
    current_user: UserEntity = Depends(get_current_user),
    notification_service: NotificationService = Depends(get_notification_service),
) -> ApiResponse[NotificationFeedOut]:
    feed = notification_service.list_for_user(current_user)
    return ApiResponse(
        data=NotificationFeedOut(
            items=[_to_out(item) for item in feed.items],
            unread_count=feed.unread_count,
        )
    )


@router.post("/{notification_id}/read", response_model=ApiResponse[NotificationOut])
def mark_notification_read(
    notification_id: str,
    current_user: UserEntity = Depends(get_current_user),
    notification_service: NotificationService = Depends(get_notification_service),
) -> ApiResponse[NotificationOut]:
    item = notification_service.mark_read(current_user, notification_id)
    return ApiResponse(data=_to_out(item))


@router.post("/read-all", response_model=ApiResponse[dict])
def mark_all_notifications_read(
    current_user: UserEntity = Depends(get_current_user),
    notification_service: NotificationService = Depends(get_notification_service),
) -> ApiResponse[dict]:
    count = notification_service.mark_all_read(current_user)
    return ApiResponse(data={"marked_read": count})
