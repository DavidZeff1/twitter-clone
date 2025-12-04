import { query } from "../../config/database";
import { TweetEngagementCounts } from "./engagement.types";

interface TweetInfoRow {
  id: string;
  user_id: string;
  like_count: number;
  retweet_count: number;
}

interface LikeRow {
  user_id: string;
  tweet_id: string;
  created_at: Date;
}

interface RetweetRow {
  user_id: string;
  tweet_id: string;
  created_at: Date;
}

interface BookmarkRow {
  user_id: string;
  tweet_id: string;
  created_at: Date;
}

interface UserRow {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  is_verified: boolean;
}

export const engagementRepository = {
  // ==================== LIKES ====================

  async isLiked(userId: string, tweetId: string): Promise<boolean> {
    const result = await query(
      "SELECT 1 FROM likes WHERE user_id = $1 AND tweet_id = $2",
      [userId, tweetId]
    );
    return result.rows.length > 0;
  },

  async like(userId: string, tweetId: string): Promise<boolean> {
    try {
      const result = await query(
        `INSERT INTO likes (user_id, tweet_id)
         VALUES ($1, $2)
         ON CONFLICT (user_id, tweet_id) DO NOTHING
         RETURNING user_id`,
        [userId, tweetId]
      );
      return result.rows.length > 0;
    } catch {
      return false;
    }
  },

  async unlike(userId: string, tweetId: string): Promise<boolean> {
    const result = await query(
      "DELETE FROM likes WHERE user_id = $1 AND tweet_id = $2",
      [userId, tweetId]
    );
    return (result.rowCount || 0) > 0;
  },

  async getLikeCount(tweetId: string): Promise<number> {
    const result = await query<{ like_count: number }>(
      "SELECT like_count FROM tweets WHERE id = $1",
      [tweetId]
    );
    return result.rows[0]?.like_count || 0;
  },

  async getUserLikes(
    userId: string,
    limit: number,
    cursorDate?: Date
  ): Promise<LikeRow[]> {
    const params: unknown[] = [userId, limit + 1];
    let cursorClause = "";

    if (cursorDate) {
      cursorClause = "AND l.created_at < $3";
      params.push(cursorDate);
    }

    const result = await query<LikeRow>(
      `SELECT l.user_id, l.tweet_id, l.created_at
       FROM likes l
       JOIN tweets t ON l.tweet_id = t.id
       WHERE l.user_id = $1 AND t.is_deleted = FALSE
       ${cursorClause}
       ORDER BY l.created_at DESC
       LIMIT $2`,
      params
    );

    return result.rows;
  },

  async getTweetLikers(
    tweetId: string,
    limit: number,
    cursorDate?: Date
  ): Promise<(UserRow & { created_at: Date })[]> {
    const params: unknown[] = [tweetId, limit + 1];
    let cursorClause = "";

    if (cursorDate) {
      cursorClause = "AND l.created_at < $3";
      params.push(cursorDate);
    }

    const result = await query<UserRow & { created_at: Date }>(
      `SELECT u.id, u.username, u.display_name, u.avatar_url, u.is_verified, l.created_at
       FROM likes l
       JOIN users u ON l.user_id = u.id
       WHERE l.tweet_id = $1
       ${cursorClause}
       ORDER BY l.created_at DESC
       LIMIT $2`,
      params
    );

    return result.rows;
  },

  // ==================== RETWEETS ====================

  async isRetweeted(userId: string, tweetId: string): Promise<boolean> {
    const result = await query(
      "SELECT 1 FROM retweets WHERE user_id = $1 AND tweet_id = $2",
      [userId, tweetId]
    );
    return result.rows.length > 0;
  },

  async retweet(userId: string, tweetId: string): Promise<boolean> {
    try {
      const result = await query(
        `INSERT INTO retweets (user_id, tweet_id)
         VALUES ($1, $2)
         ON CONFLICT (user_id, tweet_id) DO NOTHING
         RETURNING user_id`,
        [userId, tweetId]
      );
      return result.rows.length > 0;
    } catch {
      return false;
    }
  },

  async unretweet(userId: string, tweetId: string): Promise<boolean> {
    const result = await query(
      "DELETE FROM retweets WHERE user_id = $1 AND tweet_id = $2",
      [userId, tweetId]
    );
    return (result.rowCount || 0) > 0;
  },

  async getRetweetCount(tweetId: string): Promise<number> {
    const result = await query<{ retweet_count: number }>(
      "SELECT retweet_count FROM tweets WHERE id = $1",
      [tweetId]
    );
    return result.rows[0]?.retweet_count || 0;
  },

  async getUserRetweets(
    userId: string,
    limit: number,
    cursorDate?: Date
  ): Promise<RetweetRow[]> {
    const params: unknown[] = [userId, limit + 1];
    let cursorClause = "";

    if (cursorDate) {
      cursorClause = "AND r.created_at < $3";
      params.push(cursorDate);
    }

    const result = await query<RetweetRow>(
      `SELECT r.user_id, r.tweet_id, r.created_at
       FROM retweets r
       JOIN tweets t ON r.tweet_id = t.id
       WHERE r.user_id = $1 AND t.is_deleted = FALSE
       ${cursorClause}
       ORDER BY r.created_at DESC
       LIMIT $2`,
      params
    );

    return result.rows;
  },

  async getTweetRetweeters(
    tweetId: string,
    limit: number,
    cursorDate?: Date
  ): Promise<(UserRow & { created_at: Date })[]> {
    const params: unknown[] = [tweetId, limit + 1];
    let cursorClause = "";

    if (cursorDate) {
      cursorClause = "AND r.created_at < $3";
      params.push(cursorDate);
    }

    const result = await query<UserRow & { created_at: Date }>(
      `SELECT u.id, u.username, u.display_name, u.avatar_url, u.is_verified, r.created_at
       FROM retweets r
       JOIN users u ON r.user_id = u.id
       WHERE r.tweet_id = $1
       ${cursorClause}
       ORDER BY r.created_at DESC
       LIMIT $2`,
      params
    );

    return result.rows;
  },

  // ==================== BOOKMARKS ====================

  async isBookmarked(userId: string, tweetId: string): Promise<boolean> {
    const result = await query(
      "SELECT 1 FROM bookmarks WHERE user_id = $1 AND tweet_id = $2",
      [userId, tweetId]
    );
    return result.rows.length > 0;
  },

  async bookmark(userId: string, tweetId: string): Promise<boolean> {
    try {
      const result = await query(
        `INSERT INTO bookmarks (user_id, tweet_id)
         VALUES ($1, $2)
         ON CONFLICT (user_id, tweet_id) DO NOTHING
         RETURNING user_id`,
        [userId, tweetId]
      );
      return result.rows.length > 0;
    } catch {
      return false;
    }
  },

  async unbookmark(userId: string, tweetId: string): Promise<boolean> {
    const result = await query(
      "DELETE FROM bookmarks WHERE user_id = $1 AND tweet_id = $2",
      [userId, tweetId]
    );
    return (result.rowCount || 0) > 0;
  },

  async getUserBookmarks(
    userId: string,
    limit: number,
    cursorDate?: Date
  ): Promise<BookmarkRow[]> {
    const params: unknown[] = [userId, limit + 1];
    let cursorClause = "";

    if (cursorDate) {
      cursorClause = "AND b.created_at < $3";
      params.push(cursorDate);
    }

    const result = await query<BookmarkRow>(
      `SELECT b.user_id, b.tweet_id, b.created_at
       FROM bookmarks b
       JOIN tweets t ON b.tweet_id = t.id
       WHERE b.user_id = $1 AND t.is_deleted = FALSE
       ${cursorClause}
       ORDER BY b.created_at DESC
       LIMIT $2`,
      params
    );

    return result.rows;
  },

  // ==================== HELPERS ====================

  async getTweetInfo(tweetId: string): Promise<TweetInfoRow | null> {
    const result = await query<TweetInfoRow>(
      `SELECT id, user_id, like_count, retweet_count
       FROM tweets
       WHERE id = $1 AND is_deleted = FALSE`,
      [tweetId]
    );

    return result.rows[0] || null;
  },

  async getTweetAuthorId(tweetId: string): Promise<string | null> {
    const result = await query<{ user_id: string }>(
      "SELECT user_id FROM tweets WHERE id = $1",
      [tweetId]
    );
    return result.rows[0]?.user_id || null;
  },

  async getUserInfo(userId: string): Promise<{ username: string } | null> {
    const result = await query<{ username: string }>(
      "SELECT username FROM users WHERE id = $1",
      [userId]
    );
    return result.rows[0] || null;
  },

  async getEngagementCounts(
    tweetId: string
  ): Promise<TweetEngagementCounts | null> {
    const result = await query<{
      like_count: number;
      retweet_count: number;
      reply_count: number;
      quote_count: number;
      view_count: number;
    }>(
      `SELECT like_count, retweet_count, reply_count, quote_count, view_count
       FROM tweets WHERE id = $1`,
      [tweetId]
    );

    if (result.rows.length === 0) return null;

    const row = result.rows[0];
    return {
      likeCount: row.like_count,
      retweetCount: row.retweet_count,
      replyCount: row.reply_count,
      quoteCount: row.quote_count,
      viewCount: row.view_count,
    };
  },
};
