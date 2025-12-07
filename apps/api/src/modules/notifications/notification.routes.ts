import { FastifyInstance } from "fastify";
import { z } from "zod";
import { notificationController } from "./notification.controller";
import {
  validateQuery,
  validateParams,
} from "../../shared/middleware/validation.middleware";
import { authMiddleware } from "../../shared/middleware/auth.middleware";
import { AuthenticatedRequest } from "../../shared/types/common.types";

const paginationQuerySchema = z.object({
  limit: z.coerce.number().min(1).max(50).default(20),
  cursor: z.string().optional(),
});

const notificationIdSchema = z.object({
  id: z.string().uuid("Invalid notification ID"),
});

export async function notificationRoutes(app: FastifyInstance): Promise<void> {
  // Get all notifications (paginated)
  app.get(
    "/",
    {
      preHandler: [authMiddleware, validateQuery(paginationQuerySchema)],
    },
    (request, reply) =>
      notificationController.getNotifications(
        request as AuthenticatedRequest & {
          Querystring: { limit?: number; cursor?: string };
        },
        reply
      )
  );

  // Get unread notifications
  app.get(
    "/unread",
    {
      preHandler: [authMiddleware],
    },
    (request, reply) =>
      notificationController.getUnreadNotifications(
        request as AuthenticatedRequest,
        reply
      )
  );

  // Get notification count
  app.get(
    "/count",
    {
      preHandler: [authMiddleware],
    },
    (request, reply) =>
      notificationController.getCount(request as AuthenticatedRequest, reply)
  );

  // Mark single notification as read
  app.patch(
    "/:id/read",
    {
      preHandler: [authMiddleware, validateParams(notificationIdSchema)],
    },
    (request, reply) =>
      notificationController.markAsRead(
        request as AuthenticatedRequest & { Params: { id: string } },
        reply
      )
  );

  // Mark all notifications as read
  app.patch(
    "/read-all",
    {
      preHandler: [authMiddleware],
    },
    (request, reply) =>
      notificationController.markAllAsRead(
        request as AuthenticatedRequest,
        reply
      )
  );

  // Delete a notification
  app.delete(
    "/:id",
    {
      preHandler: [authMiddleware, validateParams(notificationIdSchema)],
    },
    (request, reply) =>
      notificationController.deleteNotification(
        request as AuthenticatedRequest & { Params: { id: string } },
        reply
      )
  );
}
