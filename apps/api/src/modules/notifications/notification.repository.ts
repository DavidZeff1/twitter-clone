import { query } from "../../config/database";
import {
  Notification,
  NotificationType,
  NotificationCount,
} from "./notification.types";

interface NotificationRow {
  id: string;
  user_id: string;
  type: NotificationType;
  actor_id: string;
  actor_username: string;
  actor_display_name: string;
  actor_avatar_url: string | null;
  tweet_id: string | null;
  tweet_content: string | null;
  is_read: boolean;
  created_at: Date;
}

function mapRowToNotification(row: NotificationRow): Notification {
  return {
    id: row.id,
    userId: row.user_id,
    type: row.type,
    actorId: row.actor_id,
    actorUsername: row.actor_username,
    actorDisplayName: row.actor_display_name,
    actorAvatarUrl: row.actor_avatar_url,
    tweetId: row.tweet_id,
    tweetContent: row.tweet_content,
    isRead: row.is_read,
    createdAt: row.created_at,
  };
}

export const notificationRepository = {
  async create(data: {
    userId: string;
    type: NotificationType;
    actorId: string;
    actorUsername: string;
    actorDisplayName: string;
    actorAvatarUrl: string | null;
    tweetId?: string;
    tweetContent?: string;
  }): Promise<Notification> {
    const result = await query<NotificationRow>(
      `INSERT INTO notifications (
        user_id, type, actor_id, actor_username, actor_display_name, 
        actor_avatar_url, tweet_id, tweet_content
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *`,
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

    return mapRowToNotification(result.rows[0]);
  },

  async findById(id: string): Promise<Notification | null> {
    const result = await query<NotificationRow>(
      "SELECT * FROM notifications WHERE id = $1",
      [id]
    );

    if (result.rows.length === 0) return null;
    return mapRowToNotification(result.rows[0]);
  },

  async getByUserId(
    userId: string,
    limit: number,
    cursorDate?: Date
  ): Promise<Notification[]> {
    const params: unknown[] = [userId, limit + 1];
    let cursorClause = "";

    if (cursorDate) {
      cursorClause = "AND created_at < $3";
      params.push(cursorDate);
    }

    const result = await query<NotificationRow>(
      `SELECT * FROM notifications
       WHERE user_id = $1 ${cursorClause}
       ORDER BY created_at DESC
       LIMIT $2`,
      params
    );

    return result.rows.map(mapRowToNotification);
  },

  async getUnreadByUserId(
    userId: string,
    limit: number
  ): Promise<Notification[]> {
    const result = await query<NotificationRow>(
      `SELECT * FROM notifications
       WHERE user_id = $1 AND is_read = FALSE
       ORDER BY created_at DESC
       LIMIT $2`,
      [userId, limit]
    );

    return result.rows.map(mapRowToNotification);
  },

  async markAsRead(id: string, userId: string): Promise<boolean> {
    const result = await query(
      `UPDATE notifications 
       SET is_read = TRUE 
       WHERE id = $1 AND user_id = $2`,
      [id, userId]
    );

    return (result.rowCount || 0) > 0;
  },

  async markAllAsRead(userId: string): Promise<number> {
    const result = await query(
      `UPDATE notifications 
       SET is_read = TRUE 
       WHERE user_id = $1 AND is_read = FALSE`,
      [userId]
    );

    return result.rowCount || 0;
  },

  async getCount(userId: string): Promise<NotificationCount> {
    const result = await query<{ total: string; unread: string }>(
      `SELECT 
         COUNT(*) as total,
         COUNT(*) FILTER (WHERE is_read = FALSE) as unread
       FROM notifications
       WHERE user_id = $1`,
      [userId]
    );

    return {
      total: parseInt(result.rows[0].total, 10),
      unread: parseInt(result.rows[0].unread, 10),
    };
  },

  async delete(id: string, userId: string): Promise<boolean> {
    const result = await query(
      "DELETE FROM notifications WHERE id = $1 AND user_id = $2",
      [id, userId]
    );

    return (result.rowCount || 0) > 0;
  },

  async deleteOld(userId: string, daysOld: number): Promise<number> {
    const result = await query(
      `DELETE FROM notifications 
       WHERE user_id = $1 AND created_at < NOW() - INTERVAL '1 day' * $2`,
      [userId, daysOld]
    );

    return result.rowCount || 0;
  },

  // Check for duplicate notification (to prevent spam)
  async exists(
    userId: string,
    type: NotificationType,
    actorId: string,
    tweetId?: string
  ): Promise<boolean> {
    let queryStr = `
      SELECT 1 FROM notifications
      WHERE user_id = $1 AND type = $2 AND actor_id = $3
      AND created_at > NOW() - INTERVAL '1 hour'
    `;
    const params: unknown[] = [userId, type, actorId];

    if (tweetId) {
      queryStr += " AND tweet_id = $4";
      params.push(tweetId);
    }

    const result = await query(queryStr, params);
    return result.rows.length > 0;
  },
};
