import { timelineCache } from "./timeline.cache";
import { timelineRepository } from "./timeline.repository";
import { socialCache } from "../social-graph/social.cache";
import { socialService } from "../social-graph/social.service";
import { tweetService } from "../tweets/tweet.service";
import { tweetCache } from "../tweets/tweet.cache";
import { TimelineResponse, TimelineOptions } from "./timeline.types";
import { TweetWithEngagement } from "../tweets/tweet.types";
import { config } from "../../config";
import { decodeCursor, encodeCursor } from "@twitter/shared-utils";

export const timelineService = {
  /**
   * Get home timeline for a user
   *
   * Strategy:
   * 1. Get pre-computed timeline from Redis (fan-out on write results)
   * 2. Get list of celebrities the user follows
   * 3. Fetch recent tweets from each celebrity (fan-out on read)
   * 4. Merge and sort all tweets by timestamp
   * 5. Hydrate with full tweet data
   * 6. Add engagement status
   * 7. Apply cursor-based pagination
   */
  async getHomeTimeline(
    userId: string,
    options: TimelineOptions
  ): Promise<TimelineResponse> {
    const { limit, cursor } = options;

    let cursorTimestamp: Date | undefined;
    if (cursor) {
      cursorTimestamp = decodeCursor(cursor);
    }

    // Step 1: Check if timeline exists, rebuild if needed
    const timelineExists = await timelineCache.timelineExists(userId);
    if (!timelineExists) {
      await this.rebuildTimeline(userId);
    }

    // Step 2: Get pre-computed timeline tweet IDs
    // Fetch more than needed to account for filtering and celebrity merge
    const fetchLimit = limit * 3;
    const precomputedTweetIds = await timelineCache.getTimeline(
      userId,
      0,
      fetchLimit - 1
    );

    // Step 3: Get celebrities the user follows
    const celebrityIds = await socialService.getFollowingCelebrityIds(userId);

    // Step 4: Get recent tweets from each celebrity (fan-out on read)
    const celebrityTweetIds: string[] = [];
    if (celebrityIds.length > 0) {
      const celebrityTweetsPerUser = Math.ceil(50 / celebrityIds.length); // Get ~50 total celebrity tweets

      await Promise.all(
        celebrityIds.map(async (celebId) => {
          const tweetIds = await timelineCache.getCelebrityTweets(
            celebId,
            0,
            celebrityTweetsPerUser - 1
          );
          celebrityTweetIds.push(...tweetIds);
        })
      );
    }

    // Step 5: Combine all tweet IDs and remove duplicates
    const allTweetIds = [
      ...new Set([...precomputedTweetIds, ...celebrityTweetIds]),
    ];

    if (allTweetIds.length === 0) {
      return {
        tweets: [],
        nextCursor: null,
        hasMore: false,
      };
    }

    // Step 6: Get full tweet data with engagement status
    const tweets = await tweetService.getTweetsByIds(allTweetIds, userId);

    // Step 7: Sort by creation time (newest first)
    tweets.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    // Step 8: Apply cursor filter
    let filteredTweets = tweets;
    if (cursorTimestamp) {
      filteredTweets = tweets.filter((t) => t.createdAt < cursorTimestamp);
    }

    // Step 9: Paginate
    const hasMore = filteredTweets.length > limit;
    const resultTweets = filteredTweets.slice(0, limit);

    // Step 10: Generate next cursor
    const lastTweet = resultTweets[resultTweets.length - 1];
    const nextCursor =
      hasMore && lastTweet ? encodeCursor(lastTweet.createdAt) : null;

    return {
      tweets: resultTweets,
      nextCursor,
      hasMore,
    };
  },

  /**
   * Rebuild a user's timeline from scratch
   * Called when timeline cache is empty or stale
   */
  async rebuildTimeline(userId: string): Promise<void> {
    // Get tweets from non-celebrity follows
    const tweetIds = await timelineRepository.getFollowingTweets(
      userId,
      config.fanout.timelineMaxLength,
      true // exclude celebrities
    );

    // Store in Redis
    if (tweetIds.length > 0) {
      await timelineCache.bulkAddToTimeline(userId, tweetIds);
    }
  },

  /**
   * Add a tweet to a user's timeline (called after creating own tweet)
   * This provides immediate feedback - user sees their own tweet instantly
   */
  async addOwnTweetToTimeline(userId: string, tweetId: string): Promise<void> {
    await timelineCache.addToTimeline(userId, tweetId);
  },

  /**
   * Get "For You" algorithmic timeline (simplified version)
   * In production, this would use ML-based ranking
   */
  async getForYouTimeline(
    userId: string,
    options: TimelineOptions
  ): Promise<TimelineResponse> {
    // For now, just return home timeline
    // In production, this would include:
    // - Tweets from people you might like
    // - Popular tweets in your network
    // - Trending content
    // - ML-ranked content
    return this.getHomeTimeline(userId, options);
  },

  /**
   * Refresh timeline - force rebuild
   */
  async refreshTimeline(userId: string): Promise<void> {
    await timelineCache.clearTimeline(userId);
    await this.rebuildTimeline(userId);
  },

  /**
   * Handle new follow - backfill timeline with followed user's recent tweets
   */
  async backfillTimelineForNewFollow(
    followerId: string,
    followedUserId: string,
    isCelebrity: boolean
  ): Promise<void> {
    if (isCelebrity) {
      // Don't backfill for celebrities - their tweets are fetched on read
      // Just invalidate the celebrity cache
      await socialCache.invalidateFollowingCelebrities(followerId);
      return;
    }

    // Get recent tweets from the newly followed user
    const recentTweetIds = await timelineRepository.getUserRecentTweets(
      followedUserId,
      20
    );

    if (recentTweetIds.length === 0) return;

    // Get existing timeline to merge
    const existingTimeline = await timelineCache.getTimeline(
      followerId,
      0,
      config.fanout.timelineMaxLength - 1
    );

    // Combine and get timestamps for sorting
    const allIds = [...new Set([...recentTweetIds, ...existingTimeline])];
    const timestamps = await timelineRepository.getTweetTimestamps(allIds);

    // Sort by timestamp
    allIds.sort((a, b) => {
      const timeA = timestamps.get(a)?.getTime() || 0;
      const timeB = timestamps.get(b)?.getTime() || 0;
      return timeB - timeA;
    });

    // Trim to max length
    const trimmedIds = allIds.slice(0, config.fanout.timelineMaxLength);

    // Update timeline
    await timelineCache.bulkAddToTimeline(followerId, trimmedIds);
  },

  /**
   * Handle unfollow - remove unfollowed user's tweets from timeline
   */
  async removeUnfollowedUserTweets(
    followerId: string,
    unfollowedUserId: string
  ): Promise<void> {
    // Get unfollowed user's tweet IDs that might be in timeline
    const unfollowedTweetIds = await timelineRepository.getUserRecentTweets(
      unfollowedUserId,
      100
    );

    if (unfollowedTweetIds.length === 0) return;

    // Remove each tweet from timeline
    const pipeline = await import("../../config/redis").then((m) =>
      m.redis.pipeline()
    );
    for (const tweetId of unfollowedTweetIds) {
      pipeline.lrem(REDIS_KEYS_TIMELINE(followerId), 0, tweetId);
    }
    await pipeline.exec();

    // Also invalidate celebrity cache in case they were a celebrity
    await socialCache.invalidateFollowingCelebrities(followerId);
  },
};

// Helper to avoid circular import
function REDIS_KEYS_TIMELINE(userId: string): string {
  return `timeline:${userId}`;
}
