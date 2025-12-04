export interface User {
  id: string;
  username: string;
  email: string;
  displayName: string;
  bio: string | null;
  location: string | null;
  website: string | null;
  avatarUrl: string | null;
  bannerUrl: string | null;
  followerCount: number;
  followingCount: number;
  tweetCount: number;
  isVerified: boolean;
  isCelebrity: boolean;
  isPrivate: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface PublicUser {
  id: string;
  username: string;
  displayName: string;
  bio: string | null;
  avatarUrl: string | null;
  bannerUrl: string | null;
  followerCount: number;
  followingCount: number;
  tweetCount: number;
  isVerified: boolean;
  createdAt: Date;
}

export interface UserWithFollowStatus extends PublicUser {
  isFollowing: boolean;
  isFollowedBy: boolean;
}
