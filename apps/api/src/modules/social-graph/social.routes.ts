import { FastifyInstance } from "fastify";
import { z } from "zod";
import { socialController } from "./social.controller";
import {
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

const paginationQuerySchema = z.object({
  limit: z.coerce.number().min(1).max(50).default(20),
  cursor: z.string().optional(),
});

export async function socialRoutes(app: FastifyInstance): Promise<void> {
  // Follow a user (requires auth)
  app.post(
    "/:userId/follow",
    {
      preHandler: [authMiddleware, validateParams(userIdParamsSchema)],
    },
    (request, reply) =>
      socialController.follow(
        request as AuthenticatedRequest & { Params: { userId: string } },
        reply
      )
  );

  // Unfollow a user (requires auth)
  app.delete(
    "/:userId/follow",
    {
      preHandler: [authMiddleware, validateParams(userIdParamsSchema)],
    },
    (request, reply) =>
      socialController.unfollow(
        request as AuthenticatedRequest & { Params: { userId: string } },
        reply
      )
  );

  // Get followers of a user (public, optional auth for relationship info)
  app.get(
    "/:userId/followers",
    {
      preHandler: [
        optionalAuthMiddleware,
        validateParams(userIdParamsSchema),
        validateQuery(paginationQuerySchema),
      ],
    },
    socialController.getFollowers
  );

  // Get users that a user follows (public, optional auth for relationship info)
  app.get(
    "/:userId/following",
    {
      preHandler: [
        optionalAuthMiddleware,
        validateParams(userIdParamsSchema),
        validateQuery(paginationQuerySchema),
      ],
    },
    socialController.getFollowing
  );

  // Get follow stats for a user (public)
  app.get(
    "/:userId/stats",
    {
      preHandler: [validateParams(userIdParamsSchema)],
    },
    socialController.getFollowStats
  );

  // Check if current user follows a user (requires auth)
  app.get(
    "/:userId/following/check",
    {
      preHandler: [authMiddleware, validateParams(userIdParamsSchema)],
    },
    (request, reply) =>
      socialController.checkFollowing(
        request as AuthenticatedRequest & { Params: { userId: string } },
        reply
      )
  );

  // Get mutual followers with a user (requires auth)
  app.get(
    "/:userId/followers/mutual",
    {
      preHandler: [authMiddleware, validateParams(userIdParamsSchema)],
    },
    (request, reply) =>
      socialController.getMutualFollowers(
        request as AuthenticatedRequest & { Params: { userId: string } },
        reply
      )
  );
}
