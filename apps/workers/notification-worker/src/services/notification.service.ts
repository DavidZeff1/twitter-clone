import { query } from "./database.service";

interface UserInfo {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
}

interface TweetInfo {
  id: string;
  content: string;
  user_id: string;
}

export const notificationService = {
  async getUserInfo(userId: string): Promise<UserInfo | null> {
    const result = await query<UserInfo>(
      "SELECT id, username, display_name, avatar_url FROM users WHERE id = $1",
      [userId]
    );
    return result[0] || null;
  },

  async getTweetInfo(tweetId: string): Promise<TweetInfo | null> {
    const result = await query<TweetInfo>(
      "SELECT id, content, user_id FROM tweets WHERE id = $1",
      [tweetId]
    );
    return result[0] || null;
  },

  async createNotification(data: {
    userId: string;
    type: string;
    actorId: string;
    actorUsername: string;
    actorDisplayName: string;
    actorAvatarUrl: string | null;
    tweetId?: string;
    tweetContent?: string;
  }): Promise<boolean> {
    // Don't notify yourself
    if (data.userId === data.actorId) {
      return false;
    }

    // Check for duplicate within last hour
    const existing = await query(
      `SELECT 1 FROM notifications
       WHERE user_id = $1 AND type = $2 AND actor_id = $3
       ${data.tweetId ? "AND tweet_id = $4" : ""}
       AND created_at > NOW() - INTERVAL '1 hour'
       LIMIT 1`,
      data.tweetId
        ? [data.userId, data.type, data.actorId, data.tweetId]
        : [data.userId, data.type, data.actorId]
    );

    if (existing.length > 0) {
      return false;
    }

    await query(
      `INSERT INTO notifications (
        user_id, type, actor_id, actor_username, actor_display_name,
        actor_avatar_url, tweet_id, tweet_content
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        data.userId,
        data.type,
        data.actorId,
        data.actorUsername,
        data.actorDisplayName,
        data.actorAvatarUrl,
        data.tweetId || null,
        data.tweetContent || null,
      ]
    );

    return true;
  },
};
