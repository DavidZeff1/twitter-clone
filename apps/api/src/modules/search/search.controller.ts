import { FastifyRequest, FastifyReply } from "fastify";
import { searchService } from "./search.service";

interface SearchQuery {
  q: string;
  limit?: number;
  offset?: number;
}

interface HashtagParams {
  hashtag: string;
}

interface TrendingQuery {
  limit?: number;
}

export const searchController = {
  async searchTweets(
    request: FastifyRequest<{ Querystring: SearchQuery }>,
    reply: FastifyReply
  ) {
    const { q, limit = 20, offset = 0 } = request.query;
    const currentUserId = request.user?.id;

    if (!q || q.trim().length === 0) {
      return reply.status(400).send({
        success: false,
        error: { message: "Search query is required" },
      });
    }

    const result = await searchService.searchTweets(
      q.trim(),
      currentUserId,
      Math.min(limit, 50),
      offset
    );

    return reply.send({
      success: true,
      data: { tweets: result.tweets },
      meta: {
        total: result.total,
        took: result.took,
        limit,
        offset,
      },
    });
  },

  async searchUsers(
    request: FastifyRequest<{ Querystring: SearchQuery }>,
    reply: FastifyReply
  ) {
    const { q, limit = 20, offset = 0 } = request.query;

    if (!q || q.trim().length === 0) {
      return reply.status(400).send({
        success: false,
        error: { message: "Search query is required" },
      });
    }

    const result = await searchService.searchUsers(
      q.trim(),
      Math.min(limit, 50),
      offset
    );

    return reply.send({
      success: true,
      data: { users: result.hits },
      meta: {
        total: result.total,
        took: result.took,
        limit,
        offset,
      },
    });
  },

  async searchAll(
    request: FastifyRequest<{ Querystring: SearchQuery }>,
    reply: FastifyReply
  ) {
    const { q, limit = 10 } = request.query;
    const currentUserId = request.user?.id;

    if (!q || q.trim().length === 0) {
      return reply.status(400).send({
        success: false,
        error: { message: "Search query is required" },
      });
    }

    const query = q.trim();
    const limitPerType = Math.min(limit, 20);

    // Search both in parallel
    const [tweetsResult, usersResult] = await Promise.all([
      searchService.searchTweets(query, currentUserId, limitPerType, 0),
      searchService.searchUsers(query, limitPerType, 0),
    ]);

    return reply.send({
      success: true,
      data: {
        tweets: tweetsResult.tweets,
        users: usersResult.hits,
      },
      meta: {
        tweets: { total: tweetsResult.total, took: tweetsResult.took },
        users: { total: usersResult.total, took: usersResult.took },
      },
    });
  },

  async searchByHashtag(
    request: FastifyRequest<{
      Params: HashtagParams;
      Querystring: { limit?: number; offset?: number };
    }>,
    reply: FastifyReply
  ) {
    const { hashtag } = request.params;
    const { limit = 20, offset = 0 } = request.query;
    const currentUserId = request.user?.id;

    const result = await searchService.searchTweetsByHashtag(
      hashtag,
      currentUserId,
      Math.min(limit, 50),
      offset
    );

    return reply.send({
      success: true,
      data: { tweets: result.tweets },
      meta: {
        total: result.total,
        took: result.took,
        hashtag: hashtag.replace(/^#/, ""),
        limit,
        offset,
      },
    });
  },

  async getTrending(
    request: FastifyRequest<{ Querystring: TrendingQuery }>,
    reply: FastifyReply
  ) {
    const { limit = 10 } = request.query;

    const hashtags = await searchService.getTrendingHashtags(
      Math.min(limit, 50)
    );

    return reply.send({
      success: true,
      data: { hashtags },
    });
  },
};
