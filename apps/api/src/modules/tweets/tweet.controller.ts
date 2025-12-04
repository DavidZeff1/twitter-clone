import { FastifyRequest, FastifyReply } from "fastify";
import { tweetService } from "./tweet.service";
import {
  CreateTweetSchema,
  GetTweetByIdSchema,
  TweetPaginationSchema,
} from "./tweet.schema";
import { AuthenticatedRequest } from "../../shared/types/common.types";

interface UserIdParams {
  userId: string;
}

interface TweetIdParams {
  id: string;
}

export const tweetController = {
  async create(
    request: AuthenticatedRequest & { Body: CreateTweetSchema },
    reply: FastifyReply
  ) {
    const tweet = await tweetService.createTweet(request.user.id, request.body);

    return reply.status(201).send({
      success: true,
      data: { tweet },
    });
  },

  async getById(
    request: FastifyRequest<{ Params: TweetIdParams }>,
    reply: FastifyReply
  ) {
    const currentUserId = request.user?.id;
    const tweet = await tweetService.getTweetById(
      request.params.id,
      currentUserId
    );

    return reply.send({
      success: true,
      data: { tweet },
    });
  },

  async delete(
    request: AuthenticatedRequest & { Params: TweetIdParams },
    reply: FastifyReply
  ) {
    await tweetService.deleteTweet(request.params.id, request.user.id);

    return reply.send({
      success: true,
      data: { message: "Tweet deleted successfully" },
    });
  },

  async getUserTweets(
    request: FastifyRequest<{
      Params: UserIdParams;
      Querystring: TweetPaginationSchema & { includeReplies?: boolean };
    }>,
    reply: FastifyReply
  ) {
    const { userId } = request.params;
    const { limit = 20, cursor, includeReplies } = request.query;
    const currentUserId = request.user?.id;

    const result = await tweetService.getUserTweets(
      userId,
      currentUserId,
      Math.min(limit, 50),
      cursor,
      includeReplies === true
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

  async getReplies(
    request: FastifyRequest<{
      Params: TweetIdParams;
      Querystring: TweetPaginationSchema;
    }>,
    reply: FastifyReply
  ) {
    const { id } = request.params;
    const { limit = 20, cursor } = request.query;
    const currentUserId = request.user?.id;

    const result = await tweetService.getTweetReplies(
      id,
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
};
