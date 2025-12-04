import { query } from "../../config/database";
import {
  UserProfile,
  PublicUserProfile,
  UpdateProfileInput,
  UserSearchResult,
} from "./user.types";

interface UserRow {
  id: string;
  username: string;
  email: string;
  display_name: string;
  bio: string | null;
  location: string | null;
  website: string | null;
  avatar_url: string | null;
  banner_url: string | null;
  follower_count: number;
  following_count: number;
  tweet_count: number;
  is_verified: boolean;
  is_celebrity: boolean;
  is_private: boolean;
  created_at: Date;
  updated_at: Date;
}

interface RelationRow {
  is_following: boolean;
  is_followed_by: boolean;
  is_blocked: boolean;
  is_muted: boolean;
}

function mapRowToProfile(row: UserRow): UserProfile {
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    displayName: row.display_name,
    bio: row.bio,
    location: row.location,
    website: row.website,
    avatarUrl: row.avatar_url,
    bannerUrl: row.banner_url,
    followerCount: row.follower_count,
    followingCount: row.following_count,
    tweetCount: row.tweet_count,
    isVerified: row.is_verified,
    isCelebrity: row.is_celebrity,
    isPrivate: row.is_private,
    createdAt: row.created_at,
  };
}

function mapRowToPublicProfile(row: UserRow): PublicUserProfile {
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    bio: row.bio,
    location: row.location,
    website: row.website,
    avatarUrl: row.avatar_url,
    bannerUrl: row.banner_url,
    followerCount: row.follower_count,
    followingCount: row.following_count,
    tweetCount: row.tweet_count,
    isVerified: row.is_verified,
    createdAt: row.created_at,
  };
}

export const userRepository = {
  async findById(id: string): Promise<UserProfile | null> {
    const result = await query<UserRow>(
      `SELECT id, username, email, display_name, bio, location, website,
              avatar_url, banner_url, follower_count, following_count, tweet_count,
              is_verified, is_celebrity, is_private, created_at, updated_at
       FROM users
       WHERE id = $1`,
      [id]
    );

    if (result.rows.length === 0) return null;
    return mapRowToProfile(result.rows[0]);
  },

  async findByUsername(username: string): Promise<UserProfile | null> {
    const result = await query<UserRow>(
      `SELECT id, username, email, display_name, bio, location, website,
              avatar_url, banner_url, follower_count, following_count, tweet_count,
              is_verified, is_celebrity, is_private, created_at, updated_at
       FROM users
       WHERE username = $1`,
      [username.toLowerCase()]
    );

    if (result.rows.length === 0) return null;
    return mapRowToProfile(result.rows[0]);
  },

  async findPublicById(id: string): Promise<PublicUserProfile | null> {
    const result = await query<UserRow>(
      `SELECT id, username, display_name, bio, location, website,
              avatar_url, banner_url, follower_count, following_count, tweet_count,
              is_verified, created_at
       FROM users
       WHERE id = $1`,
      [id]
    );

    if (result.rows.length === 0) return null;
    return mapRowToPublicProfile(result.rows[0]);
  },

  async findPublicByUsername(
    username: string
  ): Promise<PublicUserProfile | null> {
    const result = await query<UserRow>(
      `SELECT id, username, display_name, bio, location, website,
              avatar_url, banner_url, follower_count, following_count, tweet_count,
              is_verified, created_at
       FROM users
       WHERE username = $1`,
      [username.toLowerCase()]
    );

    if (result.rows.length === 0) return null;
    return mapRowToPublicProfile(result.rows[0]);
  },

  async getRelationship(
    currentUserId: string,
    targetUserId: string
  ): Promise<{
    isFollowing: boolean;
    isFollowedBy: boolean;
    isBlocked: boolean;
    isMuted: boolean;
  }> {
    const result = await query<RelationRow>(
      `SELECT
        EXISTS(SELECT 1 FROM follows WHERE follower_id = $1 AND following_id = $2) as is_following,
        EXISTS(SELECT 1 FROM follows WHERE follower_id = $2 AND following_id = $1) as is_followed_by,
        EXISTS(SELECT 1 FROM blocks WHERE blocker_id = $1 AND blocked_id = $2) as is_blocked,
        EXISTS(SELECT 1 FROM mutes WHERE muter_id = $1 AND muted_id = $2) as is_muted`,
      [currentUserId, targetUserId]
    );

    const row = result.rows[0];
    return {
      isFollowing: row.is_following,
      isFollowedBy: row.is_followed_by,
      isBlocked: row.is_blocked,
      isMuted: row.is_muted,
    };
  },

  async updateProfile(
    userId: string,
    data: UpdateProfileInput
  ): Promise<UserProfile | null> {
    const updates: string[] = [];
    const values: unknown[] = [];
    let paramIndex = 1;

    if (data.displayName !== undefined) {
      updates.push(`display_name = $${paramIndex++}`);
      values.push(data.displayName);
    }
    if (data.bio !== undefined) {
      updates.push(`bio = $${paramIndex++}`);
      values.push(data.bio || null);
    }
    if (data.location !== undefined) {
      updates.push(`location = $${paramIndex++}`);
      values.push(data.location || null);
    }
    if (data.website !== undefined) {
      updates.push(`website = $${paramIndex++}`);
      values.push(data.website || null);
    }
    if (data.avatarUrl !== undefined) {
      updates.push(`avatar_url = $${paramIndex++}`);
      values.push(data.avatarUrl || null);
    }
    if (data.bannerUrl !== undefined) {
      updates.push(`banner_url = $${paramIndex++}`);
      values.push(data.bannerUrl || null);
    }

    if (updates.length === 0) {
      return this.findById(userId);
    }

    updates.push(`updated_at = NOW()`);
    values.push(userId);

    const result = await query<UserRow>(
      `UPDATE users
       SET ${updates.join(", ")}
       WHERE id = $${paramIndex}
       RETURNING id, username, email, display_name, bio, location, website,
                 avatar_url, banner_url, follower_count, following_count, tweet_count,
                 is_verified, is_celebrity, is_private, created_at, updated_at`,
      values
    );

    if (result.rows.length === 0) return null;
    return mapRowToProfile(result.rows[0]);
  },

  async searchUsers(
    searchQuery: string,
    limit: number,
    cursorDate?: Date
  ): Promise<UserSearchResult[]> {
    const params: unknown[] = [`%${searchQuery.toLowerCase()}%`, limit + 1];
    let cursorClause = "";

    if (cursorDate) {
      cursorClause = "AND created_at < $3";
      params.push(cursorDate);
    }

    const result = await query<UserRow>(
      `SELECT id, username, display_name, avatar_url, is_verified, follower_count, created_at
       FROM users
       WHERE (LOWER(username) LIKE $1 OR LOWER(display_name) LIKE $1)
       ${cursorClause}
       ORDER BY follower_count DESC, created_at DESC
       LIMIT $2`,
      params
    );

    return result.rows.map((row) => ({
      id: row.id,
      username: row.username,
      displayName: row.display_name,
      avatarUrl: row.avatar_url,
      isVerified: row.is_verified,
      followerCount: row.follower_count,
    }));
  },

  async getMultipleByIds(ids: string[]): Promise<PublicUserProfile[]> {
    if (ids.length === 0) return [];

    const placeholders = ids.map((_, i) => `$${i + 1}`).join(", ");
    const result = await query<UserRow>(
      `SELECT id, username, display_name, bio, location, website,
              avatar_url, banner_url, follower_count, following_count, tweet_count,
              is_verified, created_at
       FROM users
       WHERE id IN (${placeholders})`,
      ids
    );

    return result.rows.map(mapRowToPublicProfile);
  },

  async getSuggestedUsers(
    currentUserId: string,
    limit: number = 5
  ): Promise<UserSearchResult[]> {
    // Get users with most followers that current user doesn't follow
    const result = await query<UserRow>(
      `SELECT u.id, u.username, u.display_name, u.avatar_url, u.is_verified, u.follower_count
       FROM users u
       WHERE u.id != $1
         AND NOT EXISTS (
           SELECT 1 FROM follows f WHERE f.follower_id = $1 AND f.following_id = u.id
         )
         AND NOT EXISTS (
           SELECT 1 FROM blocks b WHERE b.blocker_id = $1 AND b.blocked_id = u.id
         )
       ORDER BY u.follower_count DESC
       LIMIT $2`,
      [currentUserId, limit]
    );

    return result.rows.map((row) => ({
      id: row.id,
      username: row.username,
      displayName: row.display_name,
      avatarUrl: row.avatar_url,
      isVerified: row.is_verified,
      followerCount: row.follower_count,
    }));
  },
};
