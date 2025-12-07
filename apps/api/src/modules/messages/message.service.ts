import { messageRepository } from "./message.repository";
import {
  Conversation,
  ConversationWithParticipant,
  Message,
  MessageWithSender,
} from "./message.types";
import {
  NotFoundError,
  ForbiddenError,
  BadRequestError,
} from "../../shared/errors/base.error";
import { decodeCursor, encodeCursor } from "@twitter/shared-utils";
import { query } from "../../config/database";

export const messageService = {
  async getOrCreateConversation(
    userId: string,
    recipientId: string
  ): Promise<Conversation> {
    if (userId === recipientId) {
      throw new BadRequestError("Cannot message yourself");
    }

    // Verify recipient exists
    const recipientExists = await query("SELECT 1 FROM users WHERE id = $1", [
      recipientId,
    ]);
    if (recipientExists.rows.length === 0) {
      throw new NotFoundError("User");
    }

    // Check if blocked (optional - implement if you have blocking)
    // const isBlocked = await blockRepository.isBlocked(recipientId, userId);
    // if (isBlocked) throw new ForbiddenError('Cannot message this user');

    // Find or create conversation
    let conversation = await messageRepository.findConversationByParticipants(
      userId,
      recipientId
    );

    if (!conversation) {
      conversation = await messageRepository.createConversation(
        userId,
        recipientId
      );
    }

    return conversation;
  },

  async sendMessage(
    senderId: string,
    recipientId: string,
    content: string
  ): Promise<{
    message: Message;
    conversationId: string;
    recipientId: string;
  }> {
    if (!content.trim()) {
      throw new BadRequestError("Message cannot be empty");
    }

    if (content.length > 10000) {
      throw new BadRequestError("Message is too long (max 10000 characters)");
    }

    const conversation = await this.getOrCreateConversation(
      senderId,
      recipientId
    );
    const message = await messageRepository.createMessage(
      conversation.id,
      senderId,
      content.trim()
    );

    return {
      message,
      conversationId: conversation.id,
      recipientId,
    };
  },

  async getConversations(
    userId: string,
    limit: number,
    cursor?: string
  ): Promise<{
    conversations: ConversationWithParticipant[];
    nextCursor: string | null;
    hasMore: boolean;
  }> {
    let cursorDate: Date | undefined;
    if (cursor) {
      cursorDate = decodeCursor(cursor);
    }

    const conversations = await messageRepository.getUserConversations(
      userId,
      limit,
      cursorDate
    );

    const hasMore = conversations.length > limit;
    const result = hasMore ? conversations.slice(0, limit) : conversations;

    const lastConvo = result[result.length - 1];
    const nextCursor =
      hasMore && lastConvo?.lastMessageAt
        ? encodeCursor(lastConvo.lastMessageAt)
        : null;

    return {
      conversations: result,
      nextCursor,
      hasMore,
    };
  },

  async getMessages(
    userId: string,
    conversationId: string,
    limit: number,
    cursor?: string
  ): Promise<{
    messages: MessageWithSender[];
    nextCursor: string | null;
    hasMore: boolean;
  }> {
    // Verify user is participant
    const isParticipant = await messageRepository.isParticipant(
      conversationId,
      userId
    );
    if (!isParticipant) {
      throw new ForbiddenError(
        "You are not a participant in this conversation"
      );
    }

    let cursorDate: Date | undefined;
    if (cursor) {
      cursorDate = decodeCursor(cursor);
    }

    const messages = await messageRepository.getMessages(
      conversationId,
      limit,
      cursorDate
    );

    const hasMore = messages.length > limit;
    const result = hasMore ? messages.slice(0, limit) : messages;

    const lastMessage = result[result.length - 1];
    const nextCursor =
      hasMore && lastMessage ? encodeCursor(lastMessage.createdAt) : null;

    return {
      messages: result,
      nextCursor,
      hasMore,
    };
  },

  async markAsRead(userId: string, conversationId: string): Promise<number> {
    const isParticipant = await messageRepository.isParticipant(
      conversationId,
      userId
    );
    if (!isParticipant) {
      throw new ForbiddenError(
        "You are not a participant in this conversation"
      );
    }

    return messageRepository.markMessagesAsRead(conversationId, userId);
  },

  async getUnreadCount(userId: string): Promise<number> {
    return messageRepository.getUnreadCount(userId);
  },

  async getConversationById(
    userId: string,
    conversationId: string
  ): Promise<ConversationWithParticipant | null> {
    const isParticipant = await messageRepository.isParticipant(
      conversationId,
      userId
    );
    if (!isParticipant) {
      throw new ForbiddenError(
        "You are not a participant in this conversation"
      );
    }

    const conversations = await messageRepository.getUserConversations(
      userId,
      100
    );
    return conversations.find((c) => c.id === conversationId) || null;
  },

  async getOtherParticipant(
    conversationId: string,
    userId: string
  ): Promise<string | null> {
    return messageRepository.getOtherParticipant(conversationId, userId);
  },
};
