import Redis from "ioredis";
import { config } from "../config";

export const redis = new Redis(config.redis.url, {
  maxRetriesPerRequest: 3,
  retryStrategy(times) {
    const delay = Math.min(times * 50, 2000);
    return delay;
  },
});

redis.on("connect", () => {
  console.log("[Redis] Connected");
});

redis.on("error", (err) => {
  console.error("[Redis] Error:", err.message);
});

// Redis key helpers
export const REDIS_KEYS = {
  timeline: (userId: string) => `timeline:${userId}`,
  celebrityTweets: (userId: string) => `celebrity_tweets:${userId}`,
  followers: (userId: string) => `followers:${userId}`,
  tweet: (tweetId: string) => `tweet:${tweetId}`,
};

export async function closeRedis(): Promise<void> {
  await redis.quit();
  console.log("[Redis] Connection closed");
}
