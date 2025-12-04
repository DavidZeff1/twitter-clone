import Fastify, { FastifyInstance } from "fastify";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import sensible from "@fastify/sensible";
import jwt from "@fastify/jwt";
import cookie from "@fastify/cookie";
import { config } from "./config";
import { AppError, ValidationError } from "./shared/errors/base.error";
import { authRoutes } from "./modules/auth/auth.routes";
import { userRoutes } from "./modules/users/user.routes";
import { socialRoutes } from "./modules/social-graph/social.routes";
import { tweetRoutes, userTweetsRoutes } from "./modules/tweets/tweet.routes";
import {
  engagementRoutes,
  userLikesRoutes,
} from "./modules/engagement/engagement.routes";
import { timelineRoutes } from "./modules/timeline/timeline.routes";

export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({
    logger: {
      level: config.isDev ? "debug" : "info",
      transport: config.isDev
        ? {
            target: "pino-pretty",
            options: {
              translateTime: "HH:MM:ss Z",
              ignore: "pid,hostname",
            },
          }
        : undefined,
    },
    trustProxy: true,
  });

  // Security plugins
  await app.register(helmet, {
    contentSecurityPolicy: false,
  });

  await app.register(cors, {
    origin: config.isDev ? true : config.urls.web,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  });

  // Cookie support
  await app.register(cookie, {
    secret: config.jwt.secret,
    parseOptions: {},
  });

  // Rate limiting
  await app.register(rateLimit, {
    max: config.rateLimit.maxRequests,
    timeWindow: config.rateLimit.windowMs,
    errorResponseBuilder: () => ({
      success: false,
      error: {
        code: "RATE_LIMIT_EXCEEDED",
        message: "Too many requests, please try again later",
      },
    }),
  });

  // Sensible defaults
  await app.register(sensible);

  // JWT plugin
  await app.register(jwt, {
    secret: config.jwt.secret,
    sign: {
      expiresIn: config.jwt.accessExpiresIn,
    },
  });

  // Decorate request with user
  if (!app.hasRequestDecorator("user")) {
    app.decorateRequest("user", null);
  }

  // Global error handler
  app.setErrorHandler((error, request, reply) => {
    request.log.error(error);

    // Handle validation errors
    if (error instanceof ValidationError) {
      return reply.status(error.statusCode).send({
        success: false,
        error: {
          code: error.code,
          message: error.message,
          details: error.errors,
        },
      });
    }

    // Handle known operational errors
    if (error instanceof AppError) {
      return reply.status(error.statusCode).send({
        success: false,
        error: {
          code: error.code,
          message: error.message,
        },
      });
    }

    // Handle Fastify errors
    if ("statusCode" in error && typeof error.statusCode === "number") {
      return reply.status(error.statusCode).send({
        success: false,
        error: {
          code: "REQUEST_ERROR",
          message: error.message,
        },
      });
    }

    // Unknown errors
    return reply.status(500).send({
      success: false,
      error: {
        code: "INTERNAL_ERROR",
        message: config.isDev ? error.message : "An unexpected error occurred",
      },
    });
  });

  // Health check
  app.get("/health", async (request, reply) => {
    const { checkDatabaseHealth } = await import("./config/database");
    const { checkRedisHealth } = await import("./config/redis");
    const { checkKafkaHealth } = await import("./config/kafka");
    const { checkElasticsearchHealth } = await import("./config/elasticsearch");

    const [db, redis, kafka, es] = await Promise.all([
      checkDatabaseHealth(),
      checkRedisHealth(),
      checkKafkaHealth(),
      checkElasticsearchHealth(),
    ]);

    const allHealthy = db && redis && kafka && es;

    return reply.status(allHealthy ? 200 : 503).send({
      success: allHealthy,
      data: {
        status: allHealthy ? "healthy" : "degraded",
        services: {
          database: db ? "up" : "down",
          redis: redis ? "up" : "down",
          kafka: kafka ? "up" : "down",
          elasticsearch: es ? "up" : "down",
        },
        timestamp: new Date().toISOString(),
      },
    });
  });

  // Ready check
  app.get("/ready", async (request, reply) => {
    return reply.send({ success: true, data: { ready: true } });
  });

  // ==========================================
  // API ROUTES
  // ==========================================

  await app.register(authRoutes, { prefix: "/api/auth" });
  await app.register(userRoutes, { prefix: "/api/users" });
  await app.register(socialRoutes, { prefix: "/api/users" });
  await app.register(tweetRoutes, { prefix: "/api/tweets" });
  await app.register(userTweetsRoutes, { prefix: "/api/users" });
  await app.register(engagementRoutes, { prefix: "/api" });
  await app.register(userLikesRoutes, { prefix: "/api/users" });
  await app.register(timelineRoutes, { prefix: "/api/timeline" });

  return app;
}
