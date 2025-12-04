import Redis from "ioredis";
import { config } from "./index";

// Create Redis client
export const redis = new Redis(config.redis.url, {
  maxRetriesPerRequest: 3,
  retryStrategy(times) {
    const delay = Math.min(times * 50, 2000);
    return delay;
  },
  reconnectOnError(err) {
    const targetErrors = ["READONLY", "ECONNRESET", "ETIMEDOUT"];
    return targetErrors.some((e) => err.message.includes(e));
  },
});

redis.on("connect", () => {
  console.log("Redis connected");
});

redis.on("error", (err) => {
  console.error("Redis error:", err);
});

redis.on("close", () => {
  console.log("Redis connection closed");
});

// Redis key prefixes for organization
export const REDIS_KEYS = {
  // Timeline keys
  timeline: (userId: string) => `timeline:${userId}`,
  celebrityTweets: (userId: string) => `celebrity_tweets:${userId}`,

  // Cache keys
  tweet: (tweetId: string) => `tweet:${tweetId}`,
  user: (userId: string) => `user:${userId}`,
  userByUsername: (username: string) => `user:username:${username}`,

  // Social graph cache
  followers: (userId: string) => `followers:${userId}`,
  following: (userId: string) => `following:${userId}`,
  followingCelebrities: (userId: string) => `following_celebrities:${userId}`,

  // Session keys
  session: (sessionId: string) => `session:${sessionId}`,
  userSessions: (userId: string) => `user_sessions:${userId}`,

  // Rate limiting
  rateLimit: (userId: string, action: string) =>
    `rate_limit:${userId}:${action}`,
  rateLimitIp: (ip: string, action: string) => `rate_limit:ip:${ip}:${action}`,
} as const;

// TTL values in seconds
export const REDIS_TTL = {
  tweet: 3600, // 1 hour
  user: 1800, // 30 minutes
  followers: 300, // 5 minutes
  session: 604800, // 7 days
  rateLimit: 60, // 1 minute
} as const;

// Health check
export async function checkRedisHealth(): Promise<boolean> {
  try {
    const result = await redis.ping();
    return result === "PONG";
  } catch {
    return false;
  }
}

// Graceful shutdown
export async function closeRedis(): Promise<void> {
  await redis.quit();
  console.log("Redis connection closed");
}
