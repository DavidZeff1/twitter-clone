import { redis, REDIS_KEYS, REDIS_TTL } from "../../config/redis";
import { PublicUserProfile } from "./user.types";

export const userCache = {
  async getById(userId: string): Promise<PublicUserProfile | null> {
    const cached = await redis.get(REDIS_KEYS.user(userId));
    if (!cached) return null;

    try {
      const parsed = JSON.parse(cached);
      // Convert date string back to Date
      parsed.createdAt = new Date(parsed.createdAt);
      return parsed as PublicUserProfile;
    } catch {
      return null;
    }
  },

  async getByUsername(username: string): Promise<PublicUserProfile | null> {
    // First get the userId from username mapping
    const userId = await redis.get(
      REDIS_KEYS.userByUsername(username.toLowerCase())
    );
    if (!userId) return null;

    return this.getById(userId);
  },

  async set(user: PublicUserProfile): Promise<void> {
    const pipeline = redis.pipeline();

    // Cache by ID
    pipeline.setex(
      REDIS_KEYS.user(user.id),
      REDIS_TTL.user,
      JSON.stringify(user)
    );

    // Cache username -> ID mapping
    pipeline.setex(
      REDIS_KEYS.userByUsername(user.username.toLowerCase()),
      REDIS_TTL.user,
      user.id
    );

    await pipeline.exec();
  },

  async invalidate(userId: string, username: string): Promise<void> {
    const pipeline = redis.pipeline();
    pipeline.del(REDIS_KEYS.user(userId));
    pipeline.del(REDIS_KEYS.userByUsername(username.toLowerCase()));
    await pipeline.exec();
  },

  async getMultiple(
    userIds: string[]
  ): Promise<Map<string, PublicUserProfile>> {
    if (userIds.length === 0) return new Map();

    const pipeline = redis.pipeline();
    for (const id of userIds) {
      pipeline.get(REDIS_KEYS.user(id));
    }

    const results = await pipeline.exec();
    const userMap = new Map<string, PublicUserProfile>();

    if (!results) return userMap;

    for (let i = 0; i < userIds.length; i++) {
      const result = results[i];
      if (result && result[1]) {
        try {
          const parsed = JSON.parse(result[1] as string);
          parsed.createdAt = new Date(parsed.createdAt);
          userMap.set(userIds[i], parsed as PublicUserProfile);
        } catch {
          // Skip invalid cache entries
        }
      }
    }

    return userMap;
  },

  async setMultiple(users: PublicUserProfile[]): Promise<void> {
    if (users.length === 0) return;

    const pipeline = redis.pipeline();

    for (const user of users) {
      pipeline.setex(
        REDIS_KEYS.user(user.id),
        REDIS_TTL.user,
        JSON.stringify(user)
      );
      pipeline.setex(
        REDIS_KEYS.userByUsername(user.username.toLowerCase()),
        REDIS_TTL.user,
        user.id
      );
    }

    await pipeline.exec();
  },
};
