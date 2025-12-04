export interface FollowRelation {
  followerId: string;
  followingId: string;
  createdAt: Date;
}

export interface FollowerUser {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string | null;
  isVerified: boolean;
  followerCount: number;
  isFollowing: boolean; // Does current user follow this person?
  isFollowedBy: boolean; // Does this person follow current user?
}

export interface FollowStats {
  followerCount: number;
  followingCount: number;
}

export interface FollowResult {
  success: boolean;
  isFollowing: boolean;
  followerCount: number;
}
