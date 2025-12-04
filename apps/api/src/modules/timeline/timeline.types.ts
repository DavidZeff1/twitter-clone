import { TweetWithEngagement } from "../tweets/tweet.types";

export interface TimelineResponse {
  tweets: TweetWithEngagement[];
  nextCursor: string | null;
  hasMore: boolean;
}

export interface TimelineEntry {
  tweetId: string;
  score: number; // timestamp for sorting
}

export interface TimelineCacheEntry {
  tweetIds: string[];
  lastUpdated: Date;
}

export interface TimelineOptions {
  limit: number;
  cursor?: string;
  includeReplies?: boolean;
}
