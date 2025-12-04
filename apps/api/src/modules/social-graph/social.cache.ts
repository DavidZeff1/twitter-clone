import { redis, REDIS_KEYS, REDIS_TTL } from "../../config/redis";

export const socialCache = {
  // Cache follower IDs for fan-out
  async getFollowerIds(userId: string): Promise<string[] | null> {
    const cached = await redis.smembers(REDIS_KEYS.followers(userId));
    if (cached.length === 0) return null;
    return cached;
  },

  async setFollowerIds(userId: string, followerIds: string[]): Promise<void> {
    if (followerIds.length === 0) return;

    const key = REDIS_KEYS.followers(userId);
    const pipeline = redis.pipeline();

    pipeline.del(key);
    if (followerIds.length > 0) {
      pipeline.sadd(key, ...followerIds);
    }
    pipeline.expire(key, REDIS_TTL.followers);

    await pipeline.exec();
  },

  async addFollower(userId: string, followerId: string): Promise<void> {
    const key = REDIS_KEYS.followers(userId);
    const exists = await redis.exists(key);

    if (exists) {
      await redis.sadd(key, followerId);
    }
    // If cache doesn't exist, don't create it - let it be populated on demand
  },

  async removeFollower(userId: string, followerId: string): Promise<void> {
    const key = REDIS_KEYS.followers(userId);
    await redis.srem(key, followerId);
  },

  async invalidateFollowers(userId: string): Promise<void> {
    await redis.del(REDIS_KEYS.followers(userId));
  },

  // Cache following IDs
  async getFollowingIds(userId: string): Promise<string[] | null> {
    const cached = await redis.smembers(REDIS_KEYS.following(userId));
    if (cached.length === 0) return null;
    return cached;
  },

  async setFollowingIds(userId: string, followingIds: string[]): Promise<void> {
    if (followingIds.length === 0) return;

    const key = REDIS_KEYS.following(userId);
    const pipeline = redis.pipeline();

    pipeline.del(key);
    if (followingIds.length > 0) {
      pipeline.sadd(key, ...followingIds);
    }
    pipeline.expire(key, REDIS_TTL.followers);

    await pipeline.exec();
  },

  async addFollowing(userId: string, followingId: string): Promise<void> {
    const key = REDIS_KEYS.following(userId);
    const exists = await redis.exists(key);

    if (exists) {
      await redis.sadd(key, followingId);
    }
  },

  async removeFollowing(userId: string, followingId: string): Promise<void> {
    const key = REDIS_KEYS.following(userId);
    await redis.srem(key, followingId);
  },

  async invalidateFollowing(userId: string): Promise<void> {
    await redis.del(REDIS_KEYS.following(userId));
  },

  // Cache celebrity IDs that a user follows (for timeline merge)
  async getFollowingCelebrities(userId: string): Promise<string[] | null> {
    const cached = await redis.smembers(
      REDIS_KEYS.followingCelebrities(userId)
    );
    if (cached.length === 0) return null;
    return cached;
  },

  async setFollowingCelebrities(
    userId: string,
    celebrityIds: string[]
  ): Promise<void> {
    const key = REDIS_KEYS.followingCelebrities(userId);
    const pipeline = redis.pipeline();

    pipeline.del(key);
    if (celebrityIds.length > 0) {
      pipeline.sadd(key, ...celebrityIds);
    }
    pipeline.expire(key, REDIS_TTL.followers);

    await pipeline.exec();
  },

  async addFollowingCelebrity(
    userId: string,
    celebrityId: string
  ): Promise<void> {
    const key = REDIS_KEYS.followingCelebrities(userId);
    await redis.sadd(key, celebrityId);
    await redis.expire(key, REDIS_TTL.followers);
  },

  async removeFollowingCelebrity(
    userId: string,
    celebrityId: string
  ): Promise<void> {
    await redis.srem(REDIS_KEYS.followingCelebrities(userId), celebrityId);
  },

  async invalidateFollowingCelebrities(userId: string): Promise<void> {
    await redis.del(REDIS_KEYS.followingCelebrities(userId));
  },

  // Invalidate all social caches for a user
  async invalidateAll(userId: string): Promise<void> {
    const pipeline = redis.pipeline();
    pipeline.del(REDIS_KEYS.followers(userId));
    pipeline.del(REDIS_KEYS.following(userId));
    pipeline.del(REDIS_KEYS.followingCelebrities(userId));
    await pipeline.exec();
  },
};
