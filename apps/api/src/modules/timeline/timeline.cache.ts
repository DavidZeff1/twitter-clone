import { redis, REDIS_KEYS } from "../../config/redis";
import { config } from "../../config";

export const timelineCache = {
  // Get tweet IDs from user's pre-computed timeline
  async getTimeline(
    userId: string,
    start: number,
    stop: number
  ): Promise<string[]> {
    const key = REDIS_KEYS.timeline(userId);
    const tweetIds = await redis.lrange(key, start, stop);
    return tweetIds;
  },

  // Get timeline length
  async getTimelineLength(userId: string): Promise<number> {
    const key = REDIS_KEYS.timeline(userId);
    return redis.llen(key);
  },

  // Add tweet to user's timeline (used by fan-out worker, but also for immediate feedback)
  async addToTimeline(userId: string, tweetId: string): Promise<void> {
    const key = REDIS_KEYS.timeline(userId);
    await redis.lpush(key, tweetId);
    await redis.ltrim(key, 0, config.fanout.timelineMaxLength - 1);
  },

  // Remove tweet from timeline (when tweet is deleted or user unfollows)
  async removeFromTimeline(userId: string, tweetId: string): Promise<void> {
    const key = REDIS_KEYS.timeline(userId);
    await redis.lrem(key, 0, tweetId);
  },

  // Get celebrity tweets (fan-out on read)
  async getCelebrityTweets(
    celebrityId: string,
    start: number,
    stop: number
  ): Promise<string[]> {
    const key = REDIS_KEYS.celebrityTweets(celebrityId);
    const tweetIds = await redis.lrange(key, start, stop);
    return tweetIds;
  },

  // Add tweet to celebrity's tweet list
  async addToCelebrityTweets(
    celebrityId: string,
    tweetId: string
  ): Promise<void> {
    const key = REDIS_KEYS.celebrityTweets(celebrityId);
    await redis.lpush(key, tweetId);
    await redis.ltrim(key, 0, config.fanout.celebrityTweetsMaxLength - 1);
  },

  // Remove from celebrity tweets
  async removeFromCelebrityTweets(
    celebrityId: string,
    tweetId: string
  ): Promise<void> {
    const key = REDIS_KEYS.celebrityTweets(celebrityId);
    await redis.lrem(key, 0, tweetId);
  },

  // Check if timeline exists (to know if we need to rebuild)
  async timelineExists(userId: string): Promise<boolean> {
    const key = REDIS_KEYS.timeline(userId);
    const exists = await redis.exists(key);
    return exists === 1;
  },

  // Clear timeline (for rebuild)
  async clearTimeline(userId: string): Promise<void> {
    const key = REDIS_KEYS.timeline(userId);
    await redis.del(key);
  },

  // Bulk add to timeline (for initial population or rebuild)
  async bulkAddToTimeline(userId: string, tweetIds: string[]): Promise<void> {
    if (tweetIds.length === 0) return;

    const key = REDIS_KEYS.timeline(userId);
    const pipeline = redis.pipeline();

    pipeline.del(key);
    // Add in reverse order since LPUSH adds to front
    for (let i = tweetIds.length - 1; i >= 0; i--) {
      pipeline.lpush(key, tweetIds[i]);
    }
    pipeline.ltrim(key, 0, config.fanout.timelineMaxLength - 1);

    await pipeline.exec();
  },
};
