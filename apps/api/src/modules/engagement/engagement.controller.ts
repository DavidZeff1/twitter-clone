import { FastifyRequest, FastifyReply } from "fastify";
import { engagementService } from "./engagement.service";
import { AuthenticatedRequest } from "../../shared/types/common.types";

interface TweetIdParams {
  tweetId: string;
}

interface UserIdParams {
  userId: string;
}

interface PaginationQuery {
  limit?: number;
  cursor?: string;
}

export const engagementController = {
  // ==================== LIKES ====================

  async likeTweet(
    request: AuthenticatedRequest & { Params: TweetIdParams },
    reply: FastifyReply
  ) {
    const result = await engagementService.likeTweet(
      request.user.id,
      request.params.tweetId
    );

    return reply.send({
      success: true,
      data: result,
    });
  },

  async unlikeTweet(
    request: AuthenticatedRequest & { Params: TweetIdParams },
    reply: FastifyReply
  ) {
    const result = await engagementService.unlikeTweet(
      request.user.id,
      request.params.tweetId
    );

    return reply.send({
      success: true,
      data: result,
    });
  },

  async getUserLikes(
    request: FastifyRequest<{
      Params: UserIdParams;
      Querystring: PaginationQuery;
    }>,
    reply: FastifyReply
  ) {
    const { userId } = request.params;
    const { limit = 20, cursor } = request.query;
    const currentUserId = request.user?.id;

    const result = await engagementService.getUserLikedTweets(
      userId,
      currentUserId,
      Math.min(limit, 50),
      cursor
    );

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

  async getTweetLikers(
    request: FastifyRequest<{
      Params: TweetIdParams;
      Querystring: PaginationQuery;
    }>,
    reply: FastifyReply
  ) {
    const { tweetId } = request.params;
    const { limit = 20, cursor } = request.query;

    const result = await engagementService.getTweetLikers(
      tweetId,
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

  // ==================== RETWEETS ====================

  async retweetTweet(
    request: AuthenticatedRequest & { Params: TweetIdParams },
    reply: FastifyReply
  ) {
    const result = await engagementService.retweetTweet(
      request.user.id,
      request.params.tweetId
    );

    return reply.send({
      success: true,
      data: result,
    });
  },

  async unretweetTweet(
    request: AuthenticatedRequest & { Params: TweetIdParams },
    reply: FastifyReply
  ) {
    const result = await engagementService.unretweetTweet(
      request.user.id,
      request.params.tweetId
    );

    return reply.send({
      success: true,
      data: result,
    });
  },

  async getTweetRetweeters(
    request: FastifyRequest<{
      Params: TweetIdParams;
      Querystring: PaginationQuery;
    }>,
    reply: FastifyReply
  ) {
    const { tweetId } = request.params;
    const { limit = 20, cursor } = request.query;

    const result = await engagementService.getTweetRetweeters(
      tweetId,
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

  // ==================== BOOKMARKS ====================

  async bookmarkTweet(
    request: AuthenticatedRequest & { Params: TweetIdParams },
    reply: FastifyReply
  ) {
    const result = await engagementService.bookmarkTweet(
      request.user.id,
      request.params.tweetId
    );

    return reply.send({
      success: true,
      data: result,
    });
  },

  async unbookmarkTweet(
    request: AuthenticatedRequest & { Params: TweetIdParams },
    reply: FastifyReply
  ) {
    const result = await engagementService.unbookmarkTweet(
      request.user.id,
      request.params.tweetId
    );

    return reply.send({
      success: true,
      data: result,
    });
  },

  async getMyBookmarks(
    request: AuthenticatedRequest & { Querystring: PaginationQuery },
    reply: FastifyReply
  ) {
    const { limit = 20, cursor } = request.query;

    const result = await engagementService.getUserBookmarks(
      request.user.id,
      Math.min(limit, 50),
      cursor
    );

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

  // ==================== STATUS ====================

  async getEngagementStatus(
    request: AuthenticatedRequest & { Params: TweetIdParams },
    reply: FastifyReply
  ) {
    const status = await engagementService.getEngagementStatus(
      request.user.id,
      request.params.tweetId
    );

    return reply.send({
      success: true,
      data: status,
    });
  },
};
