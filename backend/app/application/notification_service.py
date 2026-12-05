from dataclasses import dataclass
from typing import List

from app.core.exceptions import NotFoundError
from app.domain.entities import NotificationEntity, UserEntity
from app.domain.repositories import NotificationRepository


@dataclass(frozen=True)
class NotificationFeed:
    items: List[NotificationEntity]
    unread_count: int


class NotificationService:
    def __init__(self, notification_repo: NotificationRepository) -> None:
        self.notification_repo = notification_repo

    def list_for_user(self, user: UserEntity) -> NotificationFeed:
        return NotificationFeed(
            items=self.notification_repo.list_for_user(user.id),
            unread_count=self.notification_repo.count_unread(user.id),
        )

    def mark_read(self, user: UserEntity, notification_id: str) -> NotificationEntity:
        updated = self.notification_repo.mark_read(notification_id, user.id)
        if updated is None:
            raise NotFoundError("Notification")
        return updated

    def mark_all_read(self, user: UserEntity) -> int:
        return self.notification_repo.mark_all_read(user.id)
