export interface User {
  id: string;
  username: string;
  email?: string;
  displayName: string;
  bio: string | null;
  avatarUrl: string | null;
  isVerified: boolean;
  followerCount: number;
  followingCount: number;
  createdAt: string;
}
