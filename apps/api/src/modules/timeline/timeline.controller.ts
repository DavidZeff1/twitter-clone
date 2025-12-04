import { FastifyRequest, FastifyReply } from "fastify";
import { timelineService } from "./timeline.service";
import { AuthenticatedRequest } from "../../shared/types/common.types";

interface PaginationQuery {
  limit?: number;
  cursor?: string;
}

export const timelineController = {
  async getHomeTimeline(
    request: AuthenticatedRequest & { Querystring: PaginationQuery },
    reply: FastifyReply
  ) {
    const { limit = 20, cursor } = request.query;

    const result = await timelineService.getHomeTimeline(request.user.id, {
      limit: Math.min(limit, 50),
      cursor,
    });

    return reply.send({
      success: true,
      data: { tweets: result.tweets },
      meta: {
        pagination: {
          cursor: result.nextCursor,
          hasMore: result.hasMore,
        },
      },
    });
  },

  async getForYouTimeline(
    request: AuthenticatedRequest & { Querystring: PaginationQuery },
    reply: FastifyReply
  ) {
    const { limit = 20, cursor } = request.query;

    const result = await timelineService.getForYouTimeline(request.user.id, {
      limit: Math.min(limit, 50),
      cursor,
    });

    return reply.send({
      success: true,
      data: { tweets: result.tweets },
      meta: {
        pagination: {
          cursor: result.nextCursor,
          hasMore: result.hasMore,
        },
      },
    });
  },

  async refreshTimeline(request: AuthenticatedRequest, reply: FastifyReply) {
    await timelineService.refreshTimeline(request.user.id);

    return reply.send({
      success: true,
      data: { message: "Timeline refreshed" },
    });
  },
};
