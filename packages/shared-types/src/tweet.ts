export interface Tweet {
  id: string;
  userId: string;
  content: string;
  replyToId: string | null;
  quoteTweetId: string | null;
  likeCount: number;
  retweetCount: number;
  replyCount: number;
  quoteCount: number;
  viewCount: number;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
  // Denormalized author data
  authorUsername: string;
  authorDisplayName: string;
  authorAvatarUrl: string | null;
}

export interface TweetWithEngagement extends Tweet {
  isLiked: boolean;
  isRetweeted: boolean;
  isBookmarked: boolean;
}

export interface TweetWithAuthor extends Tweet {
  author: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
    isVerified: boolean;
  };
}

export interface CreateTweetInput {
  content: string;
  replyToId?: string;
  quoteTweetId?: string;
  mediaIds?: string[];
}
