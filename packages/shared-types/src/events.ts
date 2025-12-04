// Kafka event payloads

export interface TweetCreatedEvent {
  tweetId: string;
  userId: string;
  content: string;
  replyToId: string | null;
  quoteTweetId: string | null;
  followerCount: number;
  isCelebrity: boolean;
  createdAt: string;
  authorUsername: string;
  authorDisplayName: string;
  authorAvatarUrl: string | null;
}

export interface TweetDeletedEvent {
  tweetId: string;
  userId: string;
  followerCount: number;
  isCelebrity: boolean;
}

export interface TweetLikedEvent {
  tweetId: string;
  userId: string;
  tweetAuthorId: string;
  likerUsername: string;
}

export interface TweetRetweetedEvent {
  tweetId: string;
  userId: string;
  tweetAuthorId: string;
  retweeterUsername: string;
}

export interface FollowCreatedEvent {
  followerId: string;
  followingId: string;
  followerUsername: string;
}

export interface FollowDeletedEvent {
  followerId: string;
  followingId: string;
}

export interface MessageCreatedEvent {
  messageId: string;
  conversationId: string;
  senderId: string;
  recipientIds: string[];
  content: string;
  createdAt: string;
}

// Kafka topics
export const KAFKA_TOPICS = {
  TWEETS_CREATED: "tweets.created",
  TWEETS_DELETED: "tweets.deleted",
  TWEETS_LIKED: "tweets.liked",
  TWEETS_UNLIKED: "tweets.unliked",
  TWEETS_RETWEETED: "tweets.retweeted",
  FOLLOWS_CREATED: "follows.created",
  FOLLOWS_DELETED: "follows.deleted",
  MESSAGES_CREATED: "messages.created",
  MESSAGES_READ: "messages.read",
  NOTIFICATIONS_PUSH: "notifications.push",
  SEARCH_INDEX_TWEET: "search.index.tweet",
  SEARCH_INDEX_USER: "search.index.user",
} as const;

export type KafkaTopic = (typeof KAFKA_TOPICS)[keyof typeof KAFKA_TOPICS];
