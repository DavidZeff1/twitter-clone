import { FastifyInstance } from "fastify";
import { z } from "zod";
import { engagementController } from "./engagement.controller";
import {
  validateParams,
  validateQuery,
} from "../../shared/middleware/validation.middleware";
import {
  authMiddleware,
  optionalAuthMiddleware,
} from "../../shared/middleware/auth.middleware";
import { AuthenticatedRequest } from "../../shared/types/common.types";

const tweetIdParamsSchema = z.object({
  tweetId: z.string().uuid("Invalid tweet ID"),
});

const userIdParamsSchema = z.object({
  userId: z.string().uuid("Invalid user ID"),
});

const paginationQuerySchema = z.object({
  limit: z.coerce.number().min(1).max(50).default(20),
  cursor: z.string().optional(),
});

export async function engagementRoutes(app: FastifyInstance): Promise<void> {
  // ==================== LIKES ====================

  // Like a tweet
  app.post(
    "/tweets/:tweetId/like",
    {
      preHandler: [authMiddleware, validateParams(tweetIdParamsSchema)],
    },
    (request, reply) =>
      engagementController.likeTweet(
        request as AuthenticatedRequest & { Params: { tweetId: string } },
        reply
      )
  );

  // Unlike a tweet
  app.delete(
    "/tweets/:tweetId/like",
    {
      preHandler: [authMiddleware, validateParams(tweetIdParamsSchema)],
    },
    (request, reply) =>
      engagementController.unlikeTweet(
        request as AuthenticatedRequest & { Params: { tweetId: string } },
        reply
      )
  );

  // Get users who liked a tweet
  app.get(
    "/tweets/:tweetId/likes",
    {
      preHandler: [
        validateParams(tweetIdParamsSchema),
        validateQuery(paginationQuerySchema),
      ],
    },
    engagementController.getTweetLikers
  );

  // ==================== RETWEETS ====================

  // Retweet a tweet
  app.post(
    "/tweets/:tweetId/retweet",
    {
      preHandler: [authMiddleware, validateParams(tweetIdParamsSchema)],
    },
    (request, reply) =>
      engagementController.retweetTweet(
        request as AuthenticatedRequest & { Params: { tweetId: string } },
        reply
      )
  );

  // Unretweet a tweet
  app.delete(
    "/tweets/:tweetId/retweet",
    {
      preHandler: [authMiddleware, validateParams(tweetIdParamsSchema)],
    },
    (request, reply) =>
      engagementController.unretweetTweet(
        request as AuthenticatedRequest & { Params: { tweetId: string } },
        reply
      )
  );

  // Get users who retweeted a tweet
  app.get(
    "/tweets/:tweetId/retweets",
    {
      preHandler: [
        validateParams(tweetIdParamsSchema),
        validateQuery(paginationQuerySchema),
      ],
    },
    engagementController.getTweetRetweeters
  );

  // ==================== BOOKMARKS ====================

  // Bookmark a tweet
  app.post(
    "/tweets/:tweetId/bookmark",
    {
      preHandler: [authMiddleware, validateParams(tweetIdParamsSchema)],
    },
    (request, reply) =>
      engagementController.bookmarkTweet(
        request as AuthenticatedRequest & { Params: { tweetId: string } },
        reply
      )
  );

  // Unbookmark a tweet
  app.delete(
    "/tweets/:tweetId/bookmark",
    {
      preHandler: [authMiddleware, validateParams(tweetIdParamsSchema)],
    },
    (request, reply) =>
      engagementController.unbookmarkTweet(
        request as AuthenticatedRequest & { Params: { tweetId: string } },
        reply
      )
  );

  // Get my bookmarks
  app.get(
    "/bookmarks",
    {
      preHandler: [authMiddleware, validateQuery(paginationQuerySchema)],
    },
    (request, reply) =>
      engagementController.getMyBookmarks(
        request as AuthenticatedRequest & {
          Querystring: { limit?: number; cursor?: string };
        },
        reply
      )
  );

  // ==================== STATUS ====================

  // Get engagement status for a tweet
  app.get(
    "/tweets/:tweetId/engagement",
    {
      preHandler: [authMiddleware, validateParams(tweetIdParamsSchema)],
    },
    (request, reply) =>
      engagementController.getEngagementStatus(
        request as AuthenticatedRequest & { Params: { tweetId: string } },
        reply
      )
  );
}

// User likes routes (registered under /api/users)
export async function userLikesRoutes(app: FastifyInstance): Promise<void> {
  // Get a user's liked tweets
  app.get(
    "/:userId/likes",
    {
      preHandler: [
        optionalAuthMiddleware,
        validateParams(userIdParamsSchema),
        validateQuery(paginationQuerySchema),
      ],
    },
    engagementController.getUserLikes
  );
}
