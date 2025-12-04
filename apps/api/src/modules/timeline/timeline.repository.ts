import { query } from "../../config/database";

interface TweetIdRow {
  id: string;
  created_at: Date;
}

export const timelineRepository = {
  // Get tweets from users that the current user follows (for timeline rebuild)
  async getFollowingTweets(
    userId: string,
    limit: number,
    excludeCelebrities: boolean = true
  ): Promise<string[]> {
    let celebrityClause = "";
    if (excludeCelebrities) {
      celebrityClause = "AND u.is_celebrity = FALSE";
    }

    const result = await query<TweetIdRow>(
      `SELECT t.id, t.created_at
       FROM tweets t
       JOIN follows f ON t.user_id = f.following_id
       JOIN users u ON t.user_id = u.id
       WHERE f.follower_id = $1
         AND t.is_deleted = FALSE
         AND t.reply_to_id IS NULL
         ${celebrityClause}
       ORDER BY t.created_at DESC
       LIMIT $2`,
      [userId, limit]
    );

    return result.rows.map((row) => row.id);
  },

  // Get recent tweets from a specific user
  async getUserRecentTweets(userId: string, limit: number): Promise<string[]> {
    const result = await query<TweetIdRow>(
      `SELECT id, created_at
       FROM tweets
       WHERE user_id = $1
         AND is_deleted = FALSE
         AND reply_to_id IS NULL
       ORDER BY created_at DESC
       LIMIT $2`,
      [userId, limit]
    );

    return result.rows.map((row) => row.id);
  },

  // Get celebrities that a user follows
  async getFollowingCelebrities(userId: string): Promise<string[]> {
    const result = await query<{ id: string }>(
      `SELECT u.id
       FROM follows f
       JOIN users u ON f.following_id = u.id
       WHERE f.follower_id = $1 AND u.is_celebrity = TRUE`,
      [userId]
    );

    return result.rows.map((row) => row.id);
  },

  // Get tweet creation times for sorting (when merging from multiple sources)
  async getTweetTimestamps(tweetIds: string[]): Promise<Map<string, Date>> {
    if (tweetIds.length === 0) return new Map();

    const placeholders = tweetIds.map((_, i) => `$${i + 1}`).join(", ");
    const result = await query<{ id: string; created_at: Date }>(
      `SELECT id, created_at FROM tweets WHERE id IN (${placeholders})`,
      tweetIds
    );

    const timestampMap = new Map<string, Date>();
    for (const row of result.rows) {
      timestampMap.set(row.id, row.created_at);
    }

    return timestampMap;
  },

  // Check if user has any follows (to know if timeline should be empty)
  async hasFollowing(userId: string): Promise<boolean> {
    const result = await query(
      "SELECT 1 FROM follows WHERE follower_id = $1 LIMIT 1",
      [userId]
    );
    return result.rows.length > 0;
  },
};
