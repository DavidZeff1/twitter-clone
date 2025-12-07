import { FastifyRequest, FastifyReply } from "fastify";
import { messageService } from "./message.service";
import { SendMessageSchema } from "./message.schema";
import { AuthenticatedRequest } from "../../shared/types/common.types";
import { wsManager } from "./websocket.manager";

interface ConversationIdParams {
  conversationId: string;
}

interface PaginationQuery {
  limit?: number;
  cursor?: string;
}

export const messageController = {
  async sendMessage(
    request: AuthenticatedRequest & { Body: SendMessageSchema },
    reply: FastifyReply
  ) {
    const { recipientId, content } = request.body;

    const result = await messageService.sendMessage(
      request.user.id,
      recipientId,
      content
    );

    // Send real-time notification via WebSocket
    wsManager.sendToUser(recipientId, {
      type: "new_message",
      data: {
        conversationId: result.conversationId,
        message: {
          id: result.message.id,
          content: result.message.content,
          senderId: result.message.senderId,
          createdAt: result.message.createdAt,
        },
        sender: {
          id: request.user.id,
          username: request.user.username,
        },
      },
    });

    return reply.status(201).send({
      success: true,
      data: {
        message: result.message,
        conversationId: result.conversationId,
      },
    });
  },

  async getConversations(
    request: AuthenticatedRequest & { Querystring: PaginationQuery },
    reply: FastifyReply
  ) {
    const { limit = 20, cursor } = request.query;

    const result = await messageService.getConversations(
      request.user.id,
      Math.min(limit, 50),
      cursor
    );

    return reply.send({
      success: true,
      data: { conversations: result.conversations },
      meta: {
        pagination: {
          cursor: result.nextCursor,
          hasMore: result.hasMore,
        },
      },
    });
  },

  async getMessages(
    request: AuthenticatedRequest & {
      Params: ConversationIdParams;
      Querystring: PaginationQuery;
    },
    reply: FastifyReply
  ) {
    const { conversationId } = request.params;
    const { limit = 50, cursor } = request.query;

    const result = await messageService.getMessages(
      request.user.id,
      conversationId,
      Math.min(limit, 100),
      cursor
    );

    return reply.send({
      success: true,
      data: { messages: result.messages },
      meta: {
        pagination: {
          cursor: result.nextCursor,
          hasMore: result.hasMore,
        },
      },
    });
  },

  async markAsRead(
    request: AuthenticatedRequest & { Params: ConversationIdParams },
    reply: FastifyReply
  ) {
    const { conversationId } = request.params;

    const markedCount = await messageService.markAsRead(
      request.user.id,
      conversationId
    );

    // Notify sender that messages were read
    const otherParticipant = await messageService.getOtherParticipant(
      conversationId,
      request.user.id
    );

    if (otherParticipant) {
      wsManager.sendToUser(otherParticipant, {
        type: "messages_read",
        data: {
          conversationId,
          readBy: request.user.id,
        },
      });
    }

    return reply.send({
      success: true,
      data: { markedCount },
    });
  },

  async getUnreadCount(request: AuthenticatedRequest, reply: FastifyReply) {
    const count = await messageService.getUnreadCount(request.user.id);

    return reply.send({
      success: true,
      data: { unreadCount: count },
    });
  },

  async getConversation(
    request: AuthenticatedRequest & { Params: ConversationIdParams },
    reply: FastifyReply
  ) {
    const { conversationId } = request.params;

    const conversation = await messageService.getConversationById(
      request.user.id,
      conversationId
    );

    return reply.send({
      success: true,
      data: { conversation },
    });
  },
};
