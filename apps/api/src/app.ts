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
import { initializeIndices } from "./modules/search/search.index";
import { searchRoutes } from "./modules/search/search.routes";
import { notificationRoutes } from "./modules/notifications/notification.routes";
import { messageRoutes } from "./modules/messages/message.routes";
import { setupWebSocketHandler } from "./modules/messages/websocket.handler";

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
    await initializeIndices();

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

  // Add after the /ready endpoint

  // API status overview
  app.get("/api/status", async (request, reply) => {
    const endpoints = {
      auth: [
        "POST /api/auth/register",
        "POST /api/auth/login",
        "POST /api/auth/refresh",
        "POST /api/auth/logout",
        "POST /api/auth/logout-all",
        "GET  /api/auth/me",
      ],
      users: [
        "GET  /api/users/me",
        "GET  /api/users/:id",
        "GET  /api/users/by-username/:username",
        "PATCH /api/users/me",
        "GET  /api/users/search",
        "GET  /api/users/suggested",
        "GET  /api/users/:id/tweets",
        "GET  /api/users/:id/likes",
      ],
      social: [
        "POST /api/users/:id/follow",
        "DELETE /api/users/:id/follow",
        "GET  /api/users/:id/followers",
        "GET  /api/users/:id/following",
        "GET  /api/users/:id/stats",
      ],
      tweets: [
        "POST /api/tweets",
        "GET  /api/tweets/:id",
        "DELETE /api/tweets/:id",
        "GET  /api/tweets/:id/replies",
      ],
      engagement: [
        "POST /api/tweets/:id/like",
        "DELETE /api/tweets/:id/like",
        "GET  /api/tweets/:id/likes",
        "POST /api/tweets/:id/retweet",
        "DELETE /api/tweets/:id/retweet",
        "GET  /api/tweets/:id/retweets",
        "POST /api/tweets/:id/bookmark",
        "DELETE /api/tweets/:id/bookmark",
        "GET  /api/bookmarks",
      ],
      timeline: [
        "GET  /api/timeline/home",
        "GET  /api/timeline/for-you",
        "POST /api/timeline/refresh",
      ],
      search: [
        "GET  /api/search/tweets",
        "GET  /api/search/users",
        "GET  /api/search/all",
        "GET  /api/search/hashtag/:tag",
        "GET  /api/search/trending",
      ],
      notifications: [
        "GET  /api/notifications",
        "GET  /api/notifications/unread",
        "GET  /api/notifications/count",
        "PATCH /api/notifications/:id/read",
        "PATCH /api/notifications/read-all",
        "DELETE /api/notifications/:id",
      ],
      messages: [
        "POST /api/messages",
        "GET  /api/messages/conversations",
        "GET  /api/messages/conversations/:id",
        "GET  /api/messages/conversations/:id/messages",
        "PATCH /api/messages/conversations/:id/read",
        "GET  /api/messages/unread-count",
        "WS   /ws?token=...",
      ],
    };

    return reply.send({
      name: "Twitter Clone API",
      version: "1.0.0",
      status: "running",
      endpoints,
      documentation: {
        health: "/health",
        ready: "/ready",
      },
    });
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
  await app.register(searchRoutes, { prefix: "/api/search" });
  await app.register(notificationRoutes, { prefix: "/api/notifications" });
  await app.register(messageRoutes, { prefix: "/api/messages" });
  setupWebSocketHandler(app);

  return app;
}
