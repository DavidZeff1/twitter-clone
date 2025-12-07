import { notificationRepository } from "./notification.repository";
import {
  Notification,
  NotificationType,
  NotificationCount,
} from "./notification.types";
import { decodeCursor, encodeCursor } from "@twitter/shared-utils";

export const notificationService = {
  async createNotification(data: {
    userId: string;
    type: NotificationType;
    actorId: string;
    actorUsername: string;
    actorDisplayName: string;
    actorAvatarUrl: string | null;
    tweetId?: string;
    tweetContent?: string;
  }): Promise<Notification | null> {
    // Don't notify yourself
    if (data.userId === data.actorId) {
      return null;
    }

    // Check for duplicate (anti-spam)
    const exists = await notificationRepository.exists(
      data.userId,
      data.type,
      data.actorId,
      data.tweetId
    );

    if (exists) {
      return null;
    }

    return notificationRepository.create(data);
  },

  async getNotifications(
    userId: string,
    limit: number,
    cursor?: string
  ): Promise<{
    notifications: Notification[];
    nextCursor: string | null;
    hasMore: boolean;
  }> {
    let cursorDate: Date | undefined;
    if (cursor) {
      cursorDate = decodeCursor(cursor);
    }

    const notifications = await notificationRepository.getByUserId(
      userId,
      limit,
      cursorDate
    );

    const hasMore = notifications.length > limit;
    const resultNotifications = hasMore
      ? notifications.slice(0, limit)
      : notifications;

    const lastNotification =
      resultNotifications[resultNotifications.length - 1];
    const nextCursor =
      hasMore && lastNotification
        ? encodeCursor(lastNotification.createdAt)
        : null;

    return {
      notifications: resultNotifications,
      nextCursor,
      hasMore,
    };
  },

  async getUnreadNotifications(
    userId: string,
    limit: number = 20
  ): Promise<Notification[]> {
    return notificationRepository.getUnreadByUserId(userId, limit);
  },

  async markAsRead(notificationId: string, userId: string): Promise<boolean> {
    return notificationRepository.markAsRead(notificationId, userId);
  },

  async markAllAsRead(userId: string): Promise<number> {
    return notificationRepository.markAllAsRead(userId);
  },

  async getCount(userId: string): Promise<NotificationCount> {
    return notificationRepository.getCount(userId);
  },

  async deleteNotification(
    notificationId: string,
    userId: string
  ): Promise<boolean> {
    return notificationRepository.delete(notificationId, userId);
  },
};
