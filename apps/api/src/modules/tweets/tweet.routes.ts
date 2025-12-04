import { FastifyInstance } from "fastify";
import { z } from "zod";
import { tweetController } from "./tweet.controller";
import {
  createTweetSchema,
  getTweetByIdSchema,
  tweetPaginationSchema,
} from "./tweet.schema";
import {
  validateBody,
  validateParams,
  validateQuery,
} from "../../shared/middleware/validation.middleware";
import {
  authMiddleware,
  optionalAuthMiddleware,
} from "../../shared/middleware/auth.middleware";
import { AuthenticatedRequest } from "../../shared/types/common.types";

const userIdParamsSchema = z.object({
  userId: z.string().uuid("Invalid user ID"),
});

const userTweetsPaginationSchema = tweetPaginationSchema.extend({
  includeReplies: z.coerce.boolean().optional(),
});

export async function tweetRoutes(app: FastifyInstance): Promise<void> {
  // Create a tweet (requires auth)
  app.post(
    "/",
    {
      preHandler: [authMiddleware, validateBody(createTweetSchema)],
    },
    (request, reply) =>
      tweetController.create(
        request as AuthenticatedRequest & {
          Body: z.infer<typeof createTweetSchema>;
        },
        reply
      )
  );

  // Get a tweet by ID (public, optional auth for engagement status)
  app.get(
    "/:id",
    {
      preHandler: [optionalAuthMiddleware, validateParams(getTweetByIdSchema)],
    },
    tweetController.getById
  );

  // Delete a tweet (requires auth)
  app.delete(
    "/:id",
    {
      preHandler: [authMiddleware, validateParams(getTweetByIdSchema)],
    },
    (request, reply) =>
      tweetController.delete(
        request as AuthenticatedRequest & { Params: { id: string } },
        reply
      )
  );

  // Get replies to a tweet (public, optional auth)
  app.get(
    "/:id/replies",
    {
      preHandler: [
        optionalAuthMiddleware,
        validateParams(getTweetByIdSchema),
        validateQuery(tweetPaginationSchema),
      ],
    },
    tweetController.getReplies
  );
}

// Separate routes for user tweets (registered under /api/users)
export async function userTweetsRoutes(app: FastifyInstance): Promise<void> {
  // Get a user's tweets
  app.get(
    "/:userId/tweets",
    {
      preHandler: [
        optionalAuthMiddleware,
        validateParams(userIdParamsSchema),
        validateQuery(userTweetsPaginationSchema),
      ],
    },
    tweetController.getUserTweets
  );
}
