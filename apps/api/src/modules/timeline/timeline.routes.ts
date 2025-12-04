import { FastifyInstance } from "fastify";
import { z } from "zod";
import { timelineController } from "./timeline.controller";
import { validateQuery } from "../../shared/middleware/validation.middleware";
import { authMiddleware } from "../../shared/middleware/auth.middleware";
import { AuthenticatedRequest } from "../../shared/types/common.types";

const paginationQuerySchema = z.object({
  limit: z.coerce.number().min(1).max(50).default(20),
  cursor: z.string().optional(),
});

export async function timelineRoutes(app: FastifyInstance): Promise<void> {
  // Get home timeline (following feed)
  app.get(
    "/home",
    {
      preHandler: [authMiddleware, validateQuery(paginationQuerySchema)],
    },
    (request, reply) =>
      timelineController.getHomeTimeline(
        request as AuthenticatedRequest & {
          Querystring: { limit?: number; cursor?: string };
        },
        reply
      )
  );

  // Get "For You" algorithmic timeline
  app.get(
    "/for-you",
    {
      preHandler: [authMiddleware, validateQuery(paginationQuerySchema)],
    },
    (request, reply) =>
      timelineController.getForYouTimeline(
        request as AuthenticatedRequest & {
          Querystring: { limit?: number; cursor?: string };
        },
        reply
      )
  );

  // Force refresh timeline
  app.post(
    "/refresh",
    {
      preHandler: [authMiddleware],
    },
    (request, reply) =>
      timelineController.refreshTimeline(request as AuthenticatedRequest, reply)
  );
}
