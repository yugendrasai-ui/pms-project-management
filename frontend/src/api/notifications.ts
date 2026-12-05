import { apiRequest } from "./client";
import type { AppNotification, NotificationFeed } from "./types";

export function listNotifications(): Promise<NotificationFeed> {
  return apiRequest<NotificationFeed>("/notifications");
}

export function markNotificationRead(notificationId: string): Promise<AppNotification> {
  return apiRequest<AppNotification>(`/notifications/${notificationId}/read`, {
    method: "POST",
  });
}

export function markAllNotificationsRead(): Promise<{ marked_read: number }> {
  return apiRequest<{ marked_read: number }>("/notifications/read-all", {
    method: "POST",
  });
}
