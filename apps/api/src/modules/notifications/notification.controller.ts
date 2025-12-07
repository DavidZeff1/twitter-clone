import { FastifyRequest, FastifyReply } from "fastify";
import { notificationService } from "./notification.service";
import { AuthenticatedRequest } from "../../shared/types/common.types";

interface PaginationQuery {
  limit?: number;
  cursor?: string;
}

interface NotificationIdParams {
  id: string;
}

export const notificationController = {
  async getNotifications(
    request: AuthenticatedRequest & { Querystring: PaginationQuery },
    reply: FastifyReply
  ) {
    const { limit = 20, cursor } = request.query;

    const result = await notificationService.getNotifications(
      request.user.id,
      Math.min(limit, 50),
      cursor
    );

    return reply.send({
      success: true,
      data: { notifications: result.notifications },
      meta: {
        pagination: {
          cursor: result.nextCursor,
          hasMore: result.hasMore,
        },
      },
    });
  },

  async getUnreadNotifications(
    request: AuthenticatedRequest,
    reply: FastifyReply
  ) {
    const notifications = await notificationService.getUnreadNotifications(
      request.user.id,
      50
    );

    return reply.send({
      success: true,
      data: { notifications },
    });
  },

  async getCount(request: AuthenticatedRequest, reply: FastifyReply) {
    const count = await notificationService.getCount(request.user.id);

    return reply.send({
      success: true,
      data: count,
    });
  },

  async markAsRead(
    request: AuthenticatedRequest & { Params: NotificationIdParams },
    reply: FastifyReply
  ) {
    const { id } = request.params;

    const success = await notificationService.markAsRead(id, request.user.id);

    return reply.send({
      success: true,
      data: { marked: success },
    });
  },

  async markAllAsRead(request: AuthenticatedRequest, reply: FastifyReply) {
    const count = await notificationService.markAllAsRead(request.user.id);

    return reply.send({
      success: true,
      data: { markedCount: count },
    });
  },

  async deleteNotification(
    request: AuthenticatedRequest & { Params: NotificationIdParams },
    reply: FastifyReply
  ) {
    const { id } = request.params;

    const success = await notificationService.deleteNotification(
      id,
      request.user.id
    );

    return reply.send({
      success: true,
      data: { deleted: success },
    });
  },
};
