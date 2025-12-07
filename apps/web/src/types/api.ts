export interface Notification {
  id: string;
  type: "like" | "retweet" | "follow" | "mention" | "reply";
  actorId: string;
  actorUsername: string;
  actorDisplayName: string;
  actorAvatarUrl: string | null;
  tweetId: string | null;
  tweetContent: string | null;
  isRead: boolean;
  createdAt: string;
}
