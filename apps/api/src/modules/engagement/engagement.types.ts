export interface LikeResult {
  success: boolean;
  isLiked: boolean;
  likeCount: number;
}

export interface RetweetResult {
  success: boolean;
  isRetweeted: boolean;
  retweetCount: number;
}

export interface BookmarkResult {
  success: boolean;
  isBookmarked: boolean;
}

export interface EngagementStatus {
  isLiked: boolean;
  isRetweeted: boolean;
  isBookmarked: boolean;
}

export interface LikedTweet {
  tweetId: string;
  likedAt: Date;
}

export interface BookmarkedTweet {
  tweetId: string;
  bookmarkedAt: Date;
}

export interface TweetEngagementCounts {
  likeCount: number;
  retweetCount: number;
  replyCount: number;
  quoteCount: number;
  viewCount: number;
}
