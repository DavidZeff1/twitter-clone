import { query } from "../../config/database";
import { Tweet, TweetWithAuthor, TweetAuthorInfo } from "./tweet.types";

interface TweetRow {
  id: string;
  user_id: string;
  content: string;
  reply_to_id: string | null;
  quote_tweet_id: string | null;
  like_count: number;
  retweet_count: number;
  reply_count: number;
  quote_count: number;
  view_count: number;
  is_deleted: boolean;
  created_at: Date;
  updated_at: Date;
  author_username: string;
  author_display_name: string;
  author_avatar_url: string | null;
}

interface TweetWithAuthorRow extends TweetRow {
  author_id: string;
  author_is_verified: boolean;
}

interface EngagementRow {
  tweet_id: string;
  is_liked: boolean;
  is_retweeted: boolean;
  is_bookmarked: boolean;
}

function mapRowToTweet(row: TweetRow): Tweet {
  return {
    id: row.id,
    userId: row.user_id,
    content: row.content,
    replyToId: row.reply_to_id,
    quoteTweetId: row.quote_tweet_id,
    likeCount: row.like_count,
    retweetCount: row.retweet_count,
    replyCount: row.reply_count,
    quoteCount: row.quote_count,
    viewCount: row.view_count,
    isDeleted: row.is_deleted,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    authorUsername: row.author_username,
    authorDisplayName: row.author_display_name,
    authorAvatarUrl: row.author_avatar_url,
  };
}

function mapRowToTweetWithAuthor(row: TweetWithAuthorRow): TweetWithAuthor {
  return {
    ...mapRowToTweet(row),
    author: {
      id: row.author_id || row.user_id,
      username: row.author_username,
      displayName: row.author_display_name,
      avatarUrl: row.author_avatar_url,
      isVerified: row.author_is_verified || false,
    },
  };
}

export const tweetRepository = {
  async create(data: {
    userId: string;
    content: string;
    replyToId?: string;
    quoteTweetId?: string;
    authorUsername: string;
    authorDisplayName: string;
    authorAvatarUrl: string | null;
  }): Promise<Tweet> {
    const result = await query<TweetRow>(
      `INSERT INTO tweets (
        user_id, content, reply_to_id, quote_tweet_id,
        author_username, author_display_name, author_avatar_url
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *`,
      [
        data.userId,
        data.content,
        data.replyToId || null,
        data.quoteTweetId || null,
        data.authorUsername,
        data.authorDisplayName,
        data.authorAvatarUrl,
      ]
    );

    return mapRowToTweet(result.rows[0]);
  },

  async findById(id: string): Promise<Tweet | null> {
    const result = await query<TweetRow>(
      `SELECT * FROM tweets WHERE id = $1 AND is_deleted = FALSE`,
      [id]
    );

    if (result.rows.length === 0) return null;
    return mapRowToTweet(result.rows[0]);
  },

  async findByIdWithAuthor(id: string): Promise<TweetWithAuthor | null> {
    const result = await query<TweetWithAuthorRow>(
      `SELECT t.*, u.id as author_id, u.is_verified as author_is_verified
       FROM tweets t
       JOIN users u ON t.user_id = u.id
       WHERE t.id = $1 AND t.is_deleted = FALSE`,
      [id]
    );

    if (result.rows.length === 0) return null;
    return mapRowToTweetWithAuthor(result.rows[0]);
  },

  async findMultipleByIds(ids: string[]): Promise<TweetWithAuthor[]> {
    if (ids.length === 0) return [];

    const placeholders = ids.map((_, i) => `$${i + 1}`).join(", ");
    const result = await query<TweetWithAuthorRow>(
      `SELECT t.*, u.id as author_id, u.is_verified as author_is_verified
       FROM tweets t
       JOIN users u ON t.user_id = u.id
       WHERE t.id IN (${placeholders}) AND t.is_deleted = FALSE`,
      ids
    );

    return result.rows.map(mapRowToTweetWithAuthor);
  },

  async softDelete(id: string, userId: string): Promise<boolean> {
    const result = await query(
      `UPDATE tweets SET is_deleted = TRUE, updated_at = NOW()
       WHERE id = $1 AND user_id = $2 AND is_deleted = FALSE`,
      [id, userId]
    );

    return (result.rowCount || 0) > 0;
  },

  async getUserTweets(
    userId: string,
    limit: number,
    cursorDate?: Date
  ): Promise<TweetWithAuthor[]> {
    const params: unknown[] = [userId, limit + 1];
    let cursorClause = "";

    if (cursorDate) {
      cursorClause = "AND t.created_at < $3";
      params.push(cursorDate);
    }

    const result = await query<TweetWithAuthorRow>(
      `SELECT t.*, u.id as author_id, u.is_verified as author_is_verified
       FROM tweets t
       JOIN users u ON t.user_id = u.id
       WHERE t.user_id = $1 AND t.is_deleted = FALSE AND t.reply_to_id IS NULL
       ${cursorClause}
       ORDER BY t.created_at DESC
       LIMIT $2`,
      params
    );

    return result.rows.map(mapRowToTweetWithAuthor);
  },

  async getUserTweetsAndReplies(
    userId: string,
    limit: number,
    cursorDate?: Date
  ): Promise<TweetWithAuthor[]> {
    const params: unknown[] = [userId, limit + 1];
    let cursorClause = "";

    if (cursorDate) {
      cursorClause = "AND t.created_at < $3";
      params.push(cursorDate);
    }

    const result = await query<TweetWithAuthorRow>(
      `SELECT t.*, u.id as author_id, u.is_verified as author_is_verified
       FROM tweets t
       JOIN users u ON t.user_id = u.id
       WHERE t.user_id = $1 AND t.is_deleted = FALSE
       ${cursorClause}
       ORDER BY t.created_at DESC
       LIMIT $2`,
      params
    );

    return result.rows.map(mapRowToTweetWithAuthor);
  },

  async getReplies(
    tweetId: string,
    limit: number,
    cursorDate?: Date
  ): Promise<TweetWithAuthor[]> {
    const params: unknown[] = [tweetId, limit + 1];
    let cursorClause = "";

    if (cursorDate) {
      cursorClause = "AND t.created_at < $3";
      params.push(cursorDate);
    }

    const result = await query<TweetWithAuthorRow>(
      `SELECT t.*, u.id as author_id, u.is_verified as author_is_verified
       FROM tweets t
       JOIN users u ON t.user_id = u.id
       WHERE t.reply_to_id = $1 AND t.is_deleted = FALSE
       ${cursorClause}
       ORDER BY t.created_at DESC
       LIMIT $2`,
      params
    );

    return result.rows.map(mapRowToTweetWithAuthor);
  },

  async getEngagementStatus(
    userId: string,
    tweetIds: string[]
  ): Promise<
    Map<
      string,
      { isLiked: boolean; isRetweeted: boolean; isBookmarked: boolean }
    >
  > {
    if (tweetIds.length === 0) return new Map();

    const placeholders = tweetIds.map((_, i) => `$${i + 2}`).join(", ");

    const result = await query<EngagementRow>(
      `SELECT 
         t.id as tweet_id,
         EXISTS(SELECT 1 FROM likes WHERE user_id = $1 AND tweet_id = t.id) as is_liked,
         EXISTS(SELECT 1 FROM retweets WHERE user_id = $1 AND tweet_id = t.id) as is_retweeted,
         EXISTS(SELECT 1 FROM bookmarks WHERE user_id = $1 AND tweet_id = t.id) as is_bookmarked
       FROM unnest(ARRAY[${placeholders}]::uuid[]) AS t(id)`,
      [userId, ...tweetIds]
    );

    const engagementMap = new Map<
      string,
      { isLiked: boolean; isRetweeted: boolean; isBookmarked: boolean }
    >();
    for (const row of result.rows) {
      engagementMap.set(row.tweet_id, {
        isLiked: row.is_liked,
        isRetweeted: row.is_retweeted,
        isBookmarked: row.is_bookmarked,
      });
    }

    return engagementMap;
  },

  async getAuthorInfo(userId: string): Promise<TweetAuthorInfo | null> {
    const result = await query<{
      id: string;
      username: string;
      display_name: string;
      avatar_url: string | null;
      is_verified: boolean;
      follower_count: number;
      is_celebrity: boolean;
    }>(
      `SELECT id, username, display_name, avatar_url, is_verified, follower_count, is_celebrity
       FROM users WHERE id = $1`,
      [userId]
    );

    if (result.rows.length === 0) return null;

    const row = result.rows[0];
    return {
      id: row.id,
      username: row.username,
      displayName: row.display_name,
      avatarUrl: row.avatar_url,
      isVerified: row.is_verified,
      followerCount: row.follower_count,
      isCelebrity: row.is_celebrity,
    };
  },

  async incrementViewCount(tweetId: string): Promise<void> {
    await query("UPDATE tweets SET view_count = view_count + 1 WHERE id = $1", [
      tweetId,
    ]);
  },

  async getRecentTweetsByUser(
    userId: string,
    limit: number
  ): Promise<string[]> {
    const result = await query<{ id: string }>(
      `SELECT id FROM tweets
       WHERE user_id = $1 AND is_deleted = FALSE
       ORDER BY created_at DESC
       LIMIT $2`,
      [userId, limit]
    );

    return result.rows.map((row) => row.id);
  },
};
