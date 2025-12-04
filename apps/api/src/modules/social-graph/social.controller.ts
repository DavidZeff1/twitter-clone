import { FastifyRequest, FastifyReply } from "fastify";
import { socialService } from "./social.service";
import { AuthenticatedRequest } from "../../shared/types/common.types";

interface UserIdParams {
  userId: string;
}

interface PaginationQuery {
  limit?: number;
  cursor?: string;
}

export const socialController = {
  async follow(
    request: AuthenticatedRequest & { Params: UserIdParams },
    reply: FastifyReply
  ) {
    const result = await socialService.follow(
      request.user.id,
      request.params.userId
    );

    return reply.send({
      success: true,
      data: result,
    });
  },

  async unfollow(
    request: AuthenticatedRequest & { Params: UserIdParams },
    reply: FastifyReply
  ) {
    const result = await socialService.unfollow(
      request.user.id,
      request.params.userId
    );

    return reply.send({
      success: true,
      data: result,
    });
  },

  async getFollowers(
    request: FastifyRequest<{
      Params: UserIdParams;
      Querystring: PaginationQuery;
    }>,
    reply: FastifyReply
  ) {
    const { userId } = request.params;
    const { limit = 20, cursor } = request.query;
    const currentUserId = request.user?.id;

    const result = await socialService.getFollowers(
      userId,
      currentUserId,
      Math.min(limit, 50),
      cursor
    );

    return reply.send({
      success: true,
      data: { users: result.users },
      meta: {
        pagination: {
          cursor: result.nextCursor,
          hasMore: result.hasMore,
        },
      },
    });
  },

  async getFollowing(
    request: FastifyRequest<{
      Params: UserIdParams;
      Querystring: PaginationQuery;
    }>,
    reply: FastifyReply
  ) {
    const { userId } = request.params;
    const { limit = 20, cursor } = request.query;
    const currentUserId = request.user?.id;

    const result = await socialService.getFollowing(
      userId,
      currentUserId,
      Math.min(limit, 50),
      cursor
    );

    return reply.send({
      success: true,
      data: { users: result.users },
      meta: {
        pagination: {
          cursor: result.nextCursor,
          hasMore: result.hasMore,
        },
      },
    });
  },

  async getFollowStats(
    request: FastifyRequest<{ Params: UserIdParams }>,
    reply: FastifyReply
  ) {
    const stats = await socialService.getFollowStats(request.params.userId);

    return reply.send({
      success: true,
      data: stats,
    });
  },

  async checkFollowing(
    request: AuthenticatedRequest & { Params: UserIdParams },
    reply: FastifyReply
  ) {
    const isFollowing = await socialService.isFollowing(
      request.user.id,
      request.params.userId
    );

    return reply.send({
      success: true,
      data: { isFollowing },
    });
  },

  async getMutualFollowers(
    request: AuthenticatedRequest & { Params: UserIdParams },
    reply: FastifyReply
  ) {
    const mutuals = await socialService.getMutualFollowers(
      request.user.id,
      request.params.userId
    );

    return reply.send({
      success: true,
      data: { users: mutuals },
    });
  },
};
