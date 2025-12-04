import { redis, REDIS_KEYS, REDIS_TTL } from "../../config/redis";
import { Tweet, TweetWithAuthor } from "./tweet.types";

export const tweetCache = {
  async get(tweetId: string): Promise<TweetWithAuthor | null> {
    const cached = await redis.hgetall(REDIS_KEYS.tweet(tweetId));

    if (!cached || Object.keys(cached).length === 0) return null;

    try {
      return {
        id: cached.id,
        userId: cached.userId,
        content: cached.content,
        replyToId: cached.replyToId || null,
        quoteTweetId: cached.quoteTweetId || null,
        likeCount: parseInt(cached.likeCount, 10),
        retweetCount: parseInt(cached.retweetCount, 10),
        replyCount: parseInt(cached.replyCount, 10),
        quoteCount: parseInt(cached.quoteCount, 10),
        viewCount: parseInt(cached.viewCount, 10),
        isDeleted: cached.isDeleted === "true",
        createdAt: new Date(cached.createdAt),
        updatedAt: new Date(cached.updatedAt),
        authorUsername: cached.authorUsername,
        authorDisplayName: cached.authorDisplayName,
        authorAvatarUrl: cached.authorAvatarUrl || null,
        author: {
          id: cached.userId,
          username: cached.authorUsername,
          displayName: cached.authorDisplayName,
          avatarUrl: cached.authorAvatarUrl || null,
          isVerified: cached.authorIsVerified === "true",
        },
      };
    } catch {
      return null;
    }
  },

  async set(tweet: TweetWithAuthor): Promise<void> {
    const key = REDIS_KEYS.tweet(tweet.id);

    const data: Record<string, string> = {
      id: tweet.id,
      userId: tweet.userId,
      content: tweet.content,
      replyToId: tweet.replyToId || "",
      quoteTweetId: tweet.quoteTweetId || "",
      likeCount: tweet.likeCount.toString(),
      retweetCount: tweet.retweetCount.toString(),
      replyCount: tweet.replyCount.toString(),
      quoteCount: tweet.quoteCount.toString(),
      viewCount: tweet.viewCount.toString(),
      isDeleted: tweet.isDeleted.toString(),
      createdAt: tweet.createdAt.toISOString(),
      updatedAt: tweet.updatedAt.toISOString(),
      authorUsername: tweet.authorUsername,
      authorDisplayName: tweet.authorDisplayName,
      authorAvatarUrl: tweet.authorAvatarUrl || "",
      authorIsVerified: tweet.author.isVerified.toString(),
    };

    await redis.hset(key, data);
    await redis.expire(key, REDIS_TTL.tweet);
  },

  async getMultiple(tweetIds: string[]): Promise<Map<string, TweetWithAuthor>> {
    if (tweetIds.length === 0) return new Map();

    const pipeline = redis.pipeline();
    for (const id of tweetIds) {
      pipeline.hgetall(REDIS_KEYS.tweet(id));
    }

    const results = await pipeline.exec();
    const tweetMap = new Map<string, TweetWithAuthor>();

    if (!results) return tweetMap;

    for (let i = 0; i < tweetIds.length; i++) {
      const result = results[i];
      if (result && result[1] && typeof result[1] === "object") {
        const cached = result[1] as Record<string, string>;
        if (Object.keys(cached).length > 0) {
          try {
            const tweet: TweetWithAuthor = {
              id: cached.id,
              userId: cached.userId,
              content: cached.content,
              replyToId: cached.replyToId || null,
              quoteTweetId: cached.quoteTweetId || null,
              likeCount: parseInt(cached.likeCount, 10),
              retweetCount: parseInt(cached.retweetCount, 10),
              replyCount: parseInt(cached.replyCount, 10),
              quoteCount: parseInt(cached.quoteCount, 10),
              viewCount: parseInt(cached.viewCount, 10),
              isDeleted: cached.isDeleted === "true",
              createdAt: new Date(cached.createdAt),
              updatedAt: new Date(cached.updatedAt),
              authorUsername: cached.authorUsername,
              authorDisplayName: cached.authorDisplayName,
              authorAvatarUrl: cached.authorAvatarUrl || null,
              author: {
                id: cached.userId,
                username: cached.authorUsername,
                displayName: cached.authorDisplayName,
                avatarUrl: cached.authorAvatarUrl || null,
                isVerified: cached.authorIsVerified === "true",
              },
            };
            tweetMap.set(tweetIds[i], tweet);
          } catch {
            // Skip invalid cache entries
          }
        }
      }
    }

    return tweetMap;
  },

  async setMultiple(tweets: TweetWithAuthor[]): Promise<void> {
    if (tweets.length === 0) return;

    const pipeline = redis.pipeline();

    for (const tweet of tweets) {
      const key = REDIS_KEYS.tweet(tweet.id);
      const data: Record<string, string> = {
        id: tweet.id,
        userId: tweet.userId,
        content: tweet.content,
        replyToId: tweet.replyToId || "",
        quoteTweetId: tweet.quoteTweetId || "",
        likeCount: tweet.likeCount.toString(),
        retweetCount: tweet.retweetCount.toString(),
        replyCount: tweet.replyCount.toString(),
        quoteCount: tweet.quoteCount.toString(),
        viewCount: tweet.viewCount.toString(),
        isDeleted: tweet.isDeleted.toString(),
        createdAt: tweet.createdAt.toISOString(),
        updatedAt: tweet.updatedAt.toISOString(),
        authorUsername: tweet.authorUsername,
        authorDisplayName: tweet.authorDisplayName,
        authorAvatarUrl: tweet.authorAvatarUrl || "",
        authorIsVerified: tweet.author.isVerified.toString(),
      };
      pipeline.hset(key, data);
      pipeline.expire(key, REDIS_TTL.tweet);
    }

    await pipeline.exec();
  },

  async invalidate(tweetId: string): Promise<void> {
    await redis.del(REDIS_KEYS.tweet(tweetId));
  },

  async updateEngagementCounts(
    tweetId: string,
    field: "likeCount" | "retweetCount" | "replyCount",
    increment: number
  ): Promise<void> {
    const key = REDIS_KEYS.tweet(tweetId);
    const exists = await redis.exists(key);

    if (exists) {
      await redis.hincrby(key, field, increment);
    }
  },
};
