export type NotificationType =
  | "like"
  | "retweet"
  | "follow"
  | "mention"
  | "reply"
  | "quote";

export interface Notification {
  id: string;
  userId: string;
  type: NotificationType;
  actorId: string;
  actorUsername: string;
  actorDisplayName: string;
  actorAvatarUrl: string | null;
  tweetId: string | null;
  tweetContent: string | null;
  isRead: boolean;
  createdAt: Date;
}

export interface NotificationWithActor extends Notification {
  actor: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
  };
}

export interface CreateNotificationInput {
  userId: string;
  type: NotificationType;
  actorId: string;
  tweetId?: string;
}

export interface NotificationCount {
  total: number;
  unread: number;
}
