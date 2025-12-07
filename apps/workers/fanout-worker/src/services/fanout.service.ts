import { redis, REDIS_KEYS } from "./redis.service";
import { query } from "./database.service";
import { config } from "../config";

interface FollowerBatch {
  followerIds: string[];
  offset: number;
  hasMore: boolean;
}

export const fanoutService = {
  /**
   * Get follower IDs in batches for fan-out
   */
  async getFollowerBatch(
    userId: string,
    offset: number
  ): Promise<FollowerBatch> {
    const followers = await query<{ follower_id: string }>(
      `SELECT follower_id FROM follows
       WHERE following_id = $1
       ORDER BY created_at
       LIMIT $2 OFFSET $3`,
      [userId, config.fanout.batchSize + 1, offset]
    );

    const hasMore = followers.length > config.fanout.batchSize;
    const followerIds = followers
      .slice(0, config.fanout.batchSize)
      .map((f) => f.follower_id);

    return {
      followerIds,
      offset: offset + followerIds.length,
      hasMore,
    };
  },

  /**
   * Push tweet to multiple timelines using Redis pipeline
   */
  async pushToTimelines(
    followerIds: string[],
    tweetId: string
  ): Promise<number> {
    if (followerIds.length === 0) return 0;

    const pipeline = redis.pipeline();

    for (const followerId of followerIds) {
      const key = REDIS_KEYS.timeline(followerId);
      pipeline.lpush(key, tweetId);
      pipeline.ltrim(key, 0, config.fanout.timelineMaxLength - 1);
    }

    await pipeline.exec();
    return followerIds.length;
  },

  /**
   * Remove tweet from multiple timelines
   */
  async removeFromTimelines(
    followerIds: string[],
    tweetId: string
  ): Promise<number> {
    if (followerIds.length === 0) return 0;

    const pipeline = redis.pipeline();

    for (const followerId of followerIds) {
      const key = REDIS_KEYS.timeline(followerId);
      pipeline.lrem(key, 0, tweetId);
    }

    await pipeline.exec();
    return followerIds.length;
  },

  /**
   * Add tweet to celebrity tweets list (for fan-out on read)
   */
  async addToCelebrityTweets(userId: string, tweetId: string): Promise<void> {
    const key = REDIS_KEYS.celebrityTweets(userId);
    await redis.lpush(key, tweetId);
    await redis.ltrim(key, 0, config.fanout.celebrityTweetsMaxLength - 1);
  },

  /**
   * Remove tweet from celebrity tweets list
   */
  async removeFromCelebrityTweets(
    userId: string,
    tweetId: string
  ): Promise<void> {
    const key = REDIS_KEYS.celebrityTweets(userId);
    await redis.lrem(key, 0, tweetId);
  },

  /**
   * Get recent tweets from a user for timeline backfill
   */
  async getRecentTweets(userId: string, limit: number): Promise<string[]> {
    const tweets = await query<{ id: string }>(
      `SELECT id FROM tweets
       WHERE user_id = $1 AND is_deleted = FALSE AND reply_to_id IS NULL
       ORDER BY created_at DESC
       LIMIT $2`,
      [userId, limit]
    );

    return tweets.map((t) => t.id);
  },

  /**
   * Get existing timeline for merging during backfill
   */
  async getExistingTimeline(userId: string): Promise<string[]> {
    const key = REDIS_KEYS.timeline(userId);
    return redis.lrange(key, 0, config.fanout.timelineMaxLength - 1);
  },

  /**
   * Get tweet timestamps for sorting
   */
  async getTweetTimestamps(tweetIds: string[]): Promise<Map<string, number>> {
    if (tweetIds.length === 0) return new Map();

    const placeholders = tweetIds.map((_, i) => `$${i + 1}`).join(", ");
    const tweets = await query<{ id: string; created_at: Date }>(
      `SELECT id, created_at FROM tweets WHERE id IN (${placeholders})`,
      tweetIds
    );

    const timestampMap = new Map<string, number>();
    for (const tweet of tweets) {
      timestampMap.set(tweet.id, tweet.created_at.getTime());
    }

    return timestampMap;
  },

  /**
   * Rebuild timeline with sorted tweets
   */
  async rebuildTimeline(userId: string, tweetIds: string[]): Promise<void> {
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

  /**
   * Check if user is a celebrity
   */
  async isUserCelebrity(userId: string): Promise<boolean> {
    const result = await query<{ is_celebrity: boolean }>(
      "SELECT is_celebrity FROM users WHERE id = $1",
      [userId]
    );
    return result[0]?.is_celebrity || false;
  },

  /**
   * Invalidate follower cache
   */
  async invalidateFollowerCache(userId: string): Promise<void> {
    await redis.del(REDIS_KEYS.followers(userId));
  },
};
