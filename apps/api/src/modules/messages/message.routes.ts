import { FastifyInstance } from "fastify";
import { messageController } from "./message.controller";
import {
  sendMessageSchema,
  conversationIdSchema,
  paginationSchema,
} from "./message.schema";
import {
  validateBody,
  validateParams,
  validateQuery,
} from "../../shared/middleware/validation.middleware";
import { authMiddleware } from "../../shared/middleware/auth.middleware";
import { AuthenticatedRequest } from "../../shared/types/common.types";

export async function messageRoutes(app: FastifyInstance): Promise<void> {
  // Send a message
  app.post(
    "/",
    {
      preHandler: [authMiddleware, validateBody(sendMessageSchema)],
    },
    (request, reply) =>
      messageController.sendMessage(
        request as AuthenticatedRequest & {
          Body: { recipientId: string; content: string };
        },
        reply
      )
  );

  // Get all conversations
  app.get(
    "/conversations",
    {
      preHandler: [authMiddleware, validateQuery(paginationSchema)],
    },
    (request, reply) =>
      messageController.getConversations(
        request as AuthenticatedRequest & {
          Querystring: { limit?: number; cursor?: string };
        },
        reply
      )
  );

  // Get unread message count
  app.get(
    "/unread-count",
    {
      preHandler: [authMiddleware],
    },
    (request, reply) =>
      messageController.getUnreadCount(request as AuthenticatedRequest, reply)
  );

  // Get a specific conversation
  app.get(
    "/conversations/:conversationId",
    {
      preHandler: [authMiddleware, validateParams(conversationIdSchema)],
    },
    (request, reply) =>
      messageController.getConversation(
        request as AuthenticatedRequest & {
          Params: { conversationId: string };
        },
        reply
      )
  );

  // Get messages in a conversation
  app.get(
    "/conversations/:conversationId/messages",
    {
      preHandler: [
        authMiddleware,
        validateParams(conversationIdSchema),
        validateQuery(paginationSchema),
      ],
    },
    (request, reply) =>
      messageController.getMessages(
        request as AuthenticatedRequest & {
          Params: { conversationId: string };
          Querystring: { limit?: number; cursor?: string };
        },
        reply
      )
  );

  // Mark conversation as read
  app.patch(
    "/conversations/:conversationId/read",
    {
      preHandler: [authMiddleware, validateParams(conversationIdSchema)],
    },
    (request, reply) =>
      messageController.markAsRead(
        request as AuthenticatedRequest & {
          Params: { conversationId: string };
        },
        reply
      )
  );
}
