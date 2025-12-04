import { FastifyInstance } from "fastify";
import { userController } from "./user.controller";
import {
  updateProfileSchema,
  getUserByUsernameSchema,
  getUserByIdSchema,
  searchUsersSchema,
} from "./user.schema";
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

export async function userRoutes(app: FastifyInstance): Promise<void> {
  // Search users (public, but optional auth for better suggestions)
  app.get(
    "/search",
    {
      preHandler: [optionalAuthMiddleware, validateQuery(searchUsersSchema)],
    },
    userController.searchUsers
  );

  // Get suggested users (requires auth)
  app.get(
    "/suggested",
    {
      preHandler: [authMiddleware],
    },
    (request, reply) =>
      userController.getSuggestedUsers(request as AuthenticatedRequest, reply)
  );

  // Get own full profile (requires auth)
  app.get(
    "/me",
    {
      preHandler: [authMiddleware],
    },
    (request, reply) =>
      userController.getOwnProfile(request as AuthenticatedRequest, reply)
  );

  // Update own profile (requires auth)
  app.patch(
    "/me",
    {
      preHandler: [authMiddleware, validateBody(updateProfileSchema)],
    },
    (request, reply) =>
      userController.updateProfile(
        request as AuthenticatedRequest & {
          Body: typeof updateProfileSchema._type;
        },
        reply
      )
  );

  // Get user by username (public, but optional auth for relationship info)
  app.get(
    "/by-username/:username",
    {
      preHandler: [
        optionalAuthMiddleware,
        validateParams(getUserByUsernameSchema),
      ],
    },
    userController.getByUsername
  );

  // Get user by ID (public, but optional auth for relationship info)
  app.get(
    "/:id",
    {
      preHandler: [optionalAuthMiddleware, validateParams(getUserByIdSchema)],
    },
    userController.getById
  );
}
