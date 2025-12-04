import { query, transaction } from "../../config/database";
import { FollowRelation, FollowerUser, FollowStats } from "./social.types";

interface FollowRow {
  follower_id: string;
  following_id: string;
  created_at: Date;
}

interface UserRow {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  bio: string | null;
  is_verified: boolean;
  follower_count: number;
}

interface StatsRow {
  follower_count: number;
  following_count: number;
}

interface RelationCheckRow {
  user_id: string;
  is_following: boolean;
  is_followed_by: boolean;
}

export const socialRepository = {
  async isFollowing(followerId: string, followingId: string): Promise<boolean> {
    const result = await query(
      "SELECT 1 FROM follows WHERE follower_id = $1 AND following_id = $2",
      [followerId, followingId]
    );
    return result.rows.length > 0;
  },

  async follow(
    followerId: string,
    followingId: string
  ): Promise<FollowRelation | null> {
    try {
      const result = await query<FollowRow>(
        `INSERT INTO follows (follower_id, following_id)
         VALUES ($1, $2)
         ON CONFLICT (follower_id, following_id) DO NOTHING
         RETURNING follower_id, following_id, created_at`,
        [followerId, followingId]
      );

      if (result.rows.length === 0) {
        // Already following
        return null;
      }

      const row = result.rows[0];
      return {
        followerId: row.follower_id,
        followingId: row.following_id,
        createdAt: row.created_at,
      };
    } catch (error) {
      // Foreign key violation means user doesn't exist
      return null;
    }
  },

  async unfollow(followerId: string, followingId: string): Promise<boolean> {
    const result = await query(
      "DELETE FROM follows WHERE follower_id = $1 AND following_id = $2",
      [followerId, followingId]
    );
    return (result.rowCount || 0) > 0;
  },

  async getFollowers(
    userId: string,
    limit: number,
    cursorDate?: Date
  ): Promise<UserRow[]> {
    const params: unknown[] = [userId, limit + 1];
    let cursorClause = "";

    if (cursorDate) {
      cursorClause = "AND f.created_at < $3";
      params.push(cursorDate);
    }

    const result = await query<UserRow & { created_at: Date }>(
      `SELECT u.id, u.username, u.display_name, u.avatar_url, u.bio, 
              u.is_verified, u.follower_count, f.created_at
       FROM follows f
       JOIN users u ON f.follower_id = u.id
       WHERE f.following_id = $1
       ${cursorClause}
       ORDER BY f.created_at DESC
       LIMIT $2`,
      params
    );

    return result.rows;
  },

  async getFollowing(
    userId: string,
    limit: number,
    cursorDate?: Date
  ): Promise<UserRow[]> {
    const params: unknown[] = [userId, limit + 1];
    let cursorClause = "";

    if (cursorDate) {
      cursorClause = "AND f.created_at < $3";
      params.push(cursorDate);
    }

    const result = await query<UserRow & { created_at: Date }>(
      `SELECT u.id, u.username, u.display_name, u.avatar_url, u.bio,
              u.is_verified, u.follower_count, f.created_at
       FROM follows f
       JOIN users u ON f.following_id = u.id
       WHERE f.follower_id = $1
       ${cursorClause}
       ORDER BY f.created_at DESC
       LIMIT $2`,
      params
    );

    return result.rows;
  },

  async getFollowStats(userId: string): Promise<FollowStats | null> {
    const result = await query<StatsRow>(
      "SELECT follower_count, following_count FROM users WHERE id = $1",
      [userId]
    );

    if (result.rows.length === 0) return null;

    return {
      followerCount: result.rows[0].follower_count,
      followingCount: result.rows[0].following_count,
    };
  },

  async getRelationships(
    currentUserId: string,
    userIds: string[]
  ): Promise<Map<string, { isFollowing: boolean; isFollowedBy: boolean }>> {
    if (userIds.length === 0) return new Map();

    const placeholders = userIds.map((_, i) => `$${i + 2}`).join(", ");

    const result = await query<RelationCheckRow>(
      `SELECT 
         u.id as user_id,
         EXISTS(SELECT 1 FROM follows WHERE follower_id = $1 AND following_id = u.id) as is_following,
         EXISTS(SELECT 1 FROM follows WHERE follower_id = u.id AND following_id = $1) as is_followed_by
       FROM unnest(ARRAY[${placeholders}]::uuid[]) AS u(id)`,
      [currentUserId, ...userIds]
    );

    const relationMap = new Map<
      string,
      { isFollowing: boolean; isFollowedBy: boolean }
    >();
    for (const row of result.rows) {
      relationMap.set(row.user_id, {
        isFollowing: row.is_following,
        isFollowedBy: row.is_followed_by,
      });
    }

    return relationMap;
  },

  async getFollowerIds(
    userId: string,
    limit: number,
    offset: number
  ): Promise<string[]> {
    const result = await query<{ follower_id: string }>(
      `SELECT follower_id FROM follows
       WHERE following_id = $1
       ORDER BY created_at
       LIMIT $2 OFFSET $3`,
      [userId, limit, offset]
    );

    return result.rows.map((row) => row.follower_id);
  },

  async getFollowingIds(userId: string): Promise<string[]> {
    const result = await query<{ following_id: string }>(
      "SELECT following_id FROM follows WHERE follower_id = $1",
      [userId]
    );

    return result.rows.map((row) => row.following_id);
  },

  async getFollowingCelebrityIds(userId: string): Promise<string[]> {
    const result = await query<{ id: string }>(
      `SELECT u.id
       FROM follows f
       JOIN users u ON f.following_id = u.id
       WHERE f.follower_id = $1 AND u.is_celebrity = TRUE`,
      [userId]
    );

    return result.rows.map((row) => row.id);
  },

  async getMutualFollowers(
    userId: string,
    targetUserId: string,
    limit: number = 3
  ): Promise<UserRow[]> {
    const result = await query<UserRow>(
      `SELECT u.id, u.username, u.display_name, u.avatar_url, u.bio,
              u.is_verified, u.follower_count
       FROM follows f1
       JOIN follows f2 ON f1.follower_id = f2.follower_id
       JOIN users u ON f1.follower_id = u.id
       WHERE f1.following_id = $1
         AND f2.following_id = $2
         AND f1.follower_id != $1
         AND f1.follower_id != $2
       LIMIT $3`,
      [userId, targetUserId, limit]
    );

    return result.rows;
  },

  async getUserInfo(
    userId: string
  ): Promise<{
    username: string;
    followerCount: number;
    isCelebrity: boolean;
  } | null> {
    const result = await query<{
      username: string;
      follower_count: number;
      is_celebrity: boolean;
    }>(
      "SELECT username, follower_count, is_celebrity FROM users WHERE id = $1",
      [userId]
    );

    if (result.rows.length === 0) return null;

    return {
      username: result.rows[0].username,
      followerCount: result.rows[0].follower_count,
      isCelebrity: result.rows[0].is_celebrity,
    };
  },
};
