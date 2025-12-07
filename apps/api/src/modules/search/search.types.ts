export interface SearchResult<T> {
  hits: T[];
  total: number;
  took: number;
}

export interface TweetSearchHit {
  id: string;
  userId: string;
  content: string;
  authorUsername: string;
  authorDisplayName: string;
  createdAt: string;
  score: number;
}

export interface UserSearchHit {
  id: string;
  username: string;
  displayName: string;
  bio: string | null;
  avatarUrl: string | null;
  isVerified: boolean;
  followerCount: number;
  score: number;
}

export interface SearchOptions {
  query: string;
  limit: number;
  offset: number;
}

export interface TweetSearchOptions extends SearchOptions {
  userId?: string;
  fromDate?: Date;
  toDate?: Date;
}

export interface UserSearchOptions extends SearchOptions {
  // Additional filters can be added here
}
