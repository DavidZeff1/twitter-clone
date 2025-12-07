import { query } from "../../config/database";
import {
  Conversation,
  ConversationWithParticipant,
  Message,
  MessageWithSender,
} from "./message.types";

interface ConversationRow {
  id: string;
  participant1_id: string;
  participant2_id: string;
  last_message_id: string | null;
  last_message_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

interface ConversationWithParticipantRow extends ConversationRow {
  participant_id: string;
  participant_username: string;
  participant_display_name: string;
  participant_avatar_url: string | null;
  participant_is_verified: boolean;
  last_message_content: string | null;
  last_message_sender_id: string | null;
  last_message_created_at: Date | null;
  unread_count: string;
}

interface MessageRow {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  is_read: boolean;
  created_at: Date;
}

interface MessageWithSenderRow extends MessageRow {
  sender_username: string;
  sender_display_name: string;
  sender_avatar_url: string | null;
}

function mapRowToConversation(row: ConversationRow): Conversation {
  return {
    id: row.id,
    participant1Id: row.participant1_id,
    participant2Id: row.participant2_id,
    lastMessageId: row.last_message_id,
    lastMessageAt: row.last_message_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapRowToMessage(row: MessageRow): Message {
  return {
    id: row.id,
    conversationId: row.conversation_id,
    senderId: row.sender_id,
    content: row.content,
    isRead: row.is_read,
    createdAt: row.created_at,
  };
}

export const messageRepository = {
  // ==================== CONVERSATIONS ====================

  async findConversationById(id: string): Promise<Conversation | null> {
    const result = await query<ConversationRow>(
      "SELECT * FROM conversations WHERE id = $1",
      [id]
    );

    if (result.rows.length === 0) return null;
    return mapRowToConversation(result.rows[0]);
  },

  async findConversationByParticipants(
    userId1: string,
    userId2: string
  ): Promise<Conversation | null> {
    const result = await query<ConversationRow>(
      `SELECT * FROM conversations
       WHERE (participant1_id = $1 AND participant2_id = $2)
          OR (participant1_id = $2 AND participant2_id = $1)`,
      [userId1, userId2]
    );

    if (result.rows.length === 0) return null;
    return mapRowToConversation(result.rows[0]);
  },

  async createConversation(
    userId1: string,
    userId2: string
  ): Promise<Conversation> {
    // Ensure consistent ordering
    const [p1, p2] =
      userId1 < userId2 ? [userId1, userId2] : [userId2, userId1];

    const result = await query<ConversationRow>(
      `INSERT INTO conversations (participant1_id, participant2_id)
       VALUES ($1, $2)
       ON CONFLICT (participant1_id, participant2_id) DO UPDATE
       SET updated_at = NOW()
       RETURNING *`,
      [p1, p2]
    );

    return mapRowToConversation(result.rows[0]);
  },

  async getUserConversations(
    userId: string,
    limit: number,
    cursorDate?: Date
  ): Promise<ConversationWithParticipant[]> {
    const params: unknown[] = [userId, limit + 1];
    let cursorClause = "";

    if (cursorDate) {
      cursorClause = "AND c.last_message_at < $3";
      params.push(cursorDate);
    }

    const result = await query<ConversationWithParticipantRow>(
      `SELECT 
         c.*,
         CASE 
           WHEN c.participant1_id = $1 THEN c.participant2_id
           ELSE c.participant1_id
         END as participant_id,
         u.username as participant_username,
         u.display_name as participant_display_name,
         u.avatar_url as participant_avatar_url,
         u.is_verified as participant_is_verified,
         m.content as last_message_content,
         m.sender_id as last_message_sender_id,
         m.created_at as last_message_created_at,
         (
           SELECT COUNT(*)::text FROM messages
           WHERE conversation_id = c.id
             AND sender_id != $1
             AND is_read = FALSE
         ) as unread_count
       FROM conversations c
       JOIN users u ON u.id = CASE 
         WHEN c.participant1_id = $1 THEN c.participant2_id
         ELSE c.participant1_id
       END
       LEFT JOIN messages m ON m.id = c.last_message_id
       WHERE (c.participant1_id = $1 OR c.participant2_id = $1)
         AND c.last_message_id IS NOT NULL
         ${cursorClause}
       ORDER BY c.last_message_at DESC NULLS LAST
       LIMIT $2`,
      params
    );

    return result.rows.map((row) => ({
      id: row.id,
      participant1Id: row.participant1_id,
      participant2Id: row.participant2_id,
      lastMessageId: row.last_message_id,
      lastMessageAt: row.last_message_at,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      participant: {
        id: row.participant_id,
        username: row.participant_username,
        displayName: row.participant_display_name,
        avatarUrl: row.participant_avatar_url,
        isVerified: row.participant_is_verified,
      },
      lastMessage: row.last_message_content
        ? {
            id: row.last_message_id!,
            content: row.last_message_content,
            senderId: row.last_message_sender_id!,
            createdAt: row.last_message_created_at!,
          }
        : null,
      unreadCount: parseInt(row.unread_count, 10),
    }));
  },

  async isParticipant(
    conversationId: string,
    userId: string
  ): Promise<boolean> {
    const result = await query(
      `SELECT 1 FROM conversations
       WHERE id = $1 AND (participant1_id = $2 OR participant2_id = $2)`,
      [conversationId, userId]
    );
    return result.rows.length > 0;
  },

  async getOtherParticipant(
    conversationId: string,
    userId: string
  ): Promise<string | null> {
    const result = await query<{ other_id: string }>(
      `SELECT CASE 
         WHEN participant1_id = $2 THEN participant2_id
         ELSE participant1_id
       END as other_id
       FROM conversations
       WHERE id = $1`,
      [conversationId, userId]
    );
    return result.rows[0]?.other_id || null;
  },

  // ==================== MESSAGES ====================

  async createMessage(
    conversationId: string,
    senderId: string,
    content: string
  ): Promise<Message> {
    const result = await query<MessageRow>(
      `INSERT INTO messages (conversation_id, sender_id, content)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [conversationId, senderId, content]
    );

    // Update conversation's last message
    await query(
      `UPDATE conversations
       SET last_message_id = $1, last_message_at = NOW(), updated_at = NOW()
       WHERE id = $2`,
      [result.rows[0].id, conversationId]
    );

    return mapRowToMessage(result.rows[0]);
  },

  async getMessages(
    conversationId: string,
    limit: number,
    cursorDate?: Date
  ): Promise<MessageWithSender[]> {
    const params: unknown[] = [conversationId, limit + 1];
    let cursorClause = "";

    if (cursorDate) {
      cursorClause = "AND m.created_at < $3";
      params.push(cursorDate);
    }

    const result = await query<MessageWithSenderRow>(
      `SELECT 
         m.*,
         u.username as sender_username,
         u.display_name as sender_display_name,
         u.avatar_url as sender_avatar_url
       FROM messages m
       JOIN users u ON m.sender_id = u.id
       WHERE m.conversation_id = $1 ${cursorClause}
       ORDER BY m.created_at DESC
       LIMIT $2`,
      params
    );

    return result.rows.map((row) => ({
      id: row.id,
      conversationId: row.conversation_id,
      senderId: row.sender_id,
      content: row.content,
      isRead: row.is_read,
      createdAt: row.created_at,
      sender: {
        id: row.sender_id,
        username: row.sender_username,
        displayName: row.sender_display_name,
        avatarUrl: row.sender_avatar_url,
      },
    }));
  },

  async markMessagesAsRead(
    conversationId: string,
    userId: string
  ): Promise<number> {
    const result = await query(
      `UPDATE messages
       SET is_read = TRUE
       WHERE conversation_id = $1 AND sender_id != $2 AND is_read = FALSE`,
      [conversationId, userId]
    );
    return result.rowCount || 0;
  },

  async getUnreadCount(userId: string): Promise<number> {
    const result = await query<{ count: string }>(
      `SELECT COUNT(*)::text as count
       FROM messages m
       JOIN conversations c ON m.conversation_id = c.id
       WHERE (c.participant1_id = $1 OR c.participant2_id = $1)
         AND m.sender_id != $1
         AND m.is_read = FALSE`,
      [userId]
    );
    return parseInt(result.rows[0].count, 10);
  },
};
