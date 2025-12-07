import { FastifyInstance } from "fastify";
import { z } from "zod";
import { searchController } from "./search.controller";
import {
  validateQuery,
  validateParams,
} from "../../shared/middleware/validation.middleware";
import { optionalAuthMiddleware } from "../../shared/middleware/auth.middleware";

const searchQuerySchema = z.object({
  q: z.string().min(1, "Search query is required").max(500),
  limit: z.coerce.number().min(1).max(50).default(20),
  offset: z.coerce.number().min(0).default(0),
});

const hashtagParamsSchema = z.object({
  hashtag: z.string().min(1).max(100),
});

const paginationQuerySchema = z.object({
  limit: z.coerce.number().min(1).max(50).default(20),
  offset: z.coerce.number().min(0).default(0),
});

const trendingQuerySchema = z.object({
  limit: z.coerce.number().min(1).max(50).default(10),
});

export async function searchRoutes(app: FastifyInstance): Promise<void> {
  // Search tweets
  app.get(
    "/tweets",
    {
      preHandler: [optionalAuthMiddleware, validateQuery(searchQuerySchema)],
    },
    searchController.searchTweets
  );

  // Search users
  app.get(
    "/users",
    {
      preHandler: [validateQuery(searchQuerySchema)],
    },
    searchController.searchUsers
  );

  // Search all (tweets + users)
  app.get(
    "/all",
    {
      preHandler: [optionalAuthMiddleware, validateQuery(searchQuerySchema)],
    },
    searchController.searchAll
  );

  // Search by hashtag
  app.get(
    "/hashtag/:hashtag",
    {
      preHandler: [
        optionalAuthMiddleware,
        validateParams(hashtagParamsSchema),
        validateQuery(paginationQuerySchema),
      ],
    },
    searchController.searchByHashtag
  );

  // Get trending hashtags
  app.get(
    "/trending",
    {
      preHandler: [validateQuery(trendingQuerySchema)],
    },
    searchController.getTrending
  );
}
