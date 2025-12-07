import { tweetRepository } from "./tweet.repository";
import { tweetCache } from "./tweet.cache";
import { tweetEvents } from "./tweet.events";
import {
  Tweet,
  TweetWithAuthor,
  TweetWithEngagement,
  TweetWithContext,
  CreateTweetInput,
} from "./tweet.types";
import {
  NotFoundError,
  ForbiddenError,
  BadRequestError,
} from "../../shared/errors/base.error";
import { decodeCursor, encodeCursor } from "@twitter/shared-utils";
import { extractHashtags, extractMentions } from "@twitter/shared-utils";
import { timelineCache } from "../timeline/timeline.cache";
import { searchService } from "../search/search.service";

export const tweetService = {
  async createTweet(
    userId: string,
    input: CreateTweetInput
  ): Promise<TweetWithAuthor> {
    // Get author info
    const author = await tweetRepository.getAuthorInfo(userId);
    if (!author) {
      throw new NotFoundError("User");
    }

    // Validate reply target exists
    if (input.replyToId) {
      const replyTarget = await tweetRepository.findById(input.replyToId);
      if (!replyTarget) {
        throw new BadRequestError("Tweet you are replying to does not exist");
      }
    }

    // Validate quote tweet exists
    if (input.quoteTweetId) {
      const quoteTweet = await tweetRepository.findById(input.quoteTweetId);
      if (!quoteTweet) {
        throw new BadRequestError("Tweet you are quoting does not exist");
      }
    }

    // Create tweet
    const tweet = await tweetRepository.create({
      userId,
      content: input.content,
      replyToId: input.replyToId,
      quoteTweetId: input.quoteTweetId,
      authorUsername: author.username,
      authorDisplayName: author.displayName,
      authorAvatarUrl: author.avatarUrl,
    });

    // Build full tweet with author
    const tweetWithAuthor: TweetWithAuthor = {
      ...tweet,
      author: {
        id: author.id,
        username: author.username,
        displayName: author.displayName,
        avatarUrl: author.avatarUrl,
        isVerified: author.isVerified,
      },
    };

    // Cache the tweet
    await tweetCache.set(tweetWithAuthor);

    // Add to user's own timeline for immediate visibility
    if (!input.replyToId) {
      await timelineCache.addToTimeline(userId, tweet.id);
    }

    // Emit Kafka event for fan-out
    await tweetEvents.emitTweetCreated(tweet, author);

    // Extract and process hashtags/mentions (could be async)
    const hashtags = extractHashtags(input.content);
    const mentions = extractMentions(input.content);

    searchService
      .indexTweet({
        id: tweet.id,
        userId: tweet.userId,
        content: tweet.content,
        authorUsername: author.username,
        authorDisplayName: author.displayName,
        createdAt: tweet.createdAt,
      })
      .catch((err) => console.error("[Tweet] Search indexing failed:", err));

    // TODO: Store hashtags and mentions, emit mention notifications
    // This could be handled by a separate worker

    return tweetWithAuthor;
  },

  async getTweetById(
    tweetId: string,
    currentUserId?: string
  ): Promise<TweetWithContext> {
    // Try cache first
    let tweet = await tweetCache.get(tweetId);

    if (!tweet) {
      // Fetch from database
      const dbTweet = await tweetRepository.findByIdWithAuthor(tweetId);
      if (!dbTweet) {
        throw new NotFoundError("Tweet");
      }
      tweet = dbTweet;

      // Cache for next time
      await tweetCache.set(tweet);
    }

    // Increment view count (fire and forget)
    tweetRepository.incrementViewCount(tweetId).catch(() => {});

    // Get engagement status if user is logged in
    let isLiked = false;
    let isRetweeted = false;
    let isBookmarked = false;

    if (currentUserId) {
      const engagement = await tweetRepository.getEngagementStatus(
        currentUserId,
        [tweetId]
      );
      const status = engagement.get(tweetId);
      if (status) {
        isLiked = status.isLiked;
        isRetweeted = status.isRetweeted;
        isBookmarked = status.isBookmarked;
      }
    }

    // Get reply-to tweet if exists
    let replyTo: TweetWithAuthor | null = null;
    if (tweet.replyToId) {
      replyTo = await tweetRepository.findByIdWithAuthor(tweet.replyToId);
    }

    // Get quote tweet if exists
    let quoteTweet: TweetWithAuthor | null = null;
    if (tweet.quoteTweetId) {
      quoteTweet = await tweetRepository.findByIdWithAuthor(tweet.quoteTweetId);
    }

    return {
      ...tweet,
      isLiked,
      isRetweeted,
      isBookmarked,
      replyTo,
      quoteTweet,
    };
  },

  async deleteTweet(tweetId: string, userId: string): Promise<void> {
    // Get tweet to check ownership and get info for event

    const tweet = await tweetRepository.findById(tweetId);
    if (!tweet) {
      throw new NotFoundError("Tweet");
    }

    if (tweet.userId !== userId) {
      throw new ForbiddenError("You can only delete your own tweets");
    }

    // Get author info for event
    const author = await tweetRepository.getAuthorInfo(userId);

    // Soft delete
    const deleted = await tweetRepository.softDelete(tweetId, userId);
    if (!deleted) {
      throw new NotFoundError("Tweet");
    }

    // Invalidate cache
    await tweetCache.invalidate(tweetId);

    searchService
      .deleteTweet(tweetId)
      .catch((err) =>
        console.error("[Tweet] Search index deletion failed:", err)
      );

    // Emit Kafka event for fan-out cleanup
    if (author) {
      await tweetEvents.emitTweetDeleted(
        tweetId,
        userId,
        author.followerCount,
        author.isCelebrity
      );
    }
  },

  async getUserTweets(
    userId: string,
    currentUserId: string | undefined,
    limit: number,
    cursor?: string,
    includeReplies: boolean = false
  ): Promise<{
    tweets: TweetWithEngagement[];
    nextCursor: string | null;
    hasMore: boolean;
  }> {
    let cursorDate: Date | undefined;

    if (cursor) {
      cursorDate = decodeCursor(cursor);
    }

    const tweets = includeReplies
      ? await tweetRepository.getUserTweetsAndReplies(userId, limit, cursorDate)
      : await tweetRepository.getUserTweets(userId, limit, cursorDate);

    const hasMore = tweets.length > limit;
    const resultTweets = hasMore ? tweets.slice(0, limit) : tweets;

    // Get engagement status if user is logged in
    let engagementMap = new Map<
      string,
      { isLiked: boolean; isRetweeted: boolean; isBookmarked: boolean }
    >();
    if (currentUserId && resultTweets.length > 0) {
      const tweetIds = resultTweets.map((t) => t.id);
      engagementMap = await tweetRepository.getEngagementStatus(
        currentUserId,
        tweetIds
      );
    }

    const tweetsWithEngagement: TweetWithEngagement[] = resultTweets.map(
      (tweet) => {
        const engagement = engagementMap.get(tweet.id) || {
          isLiked: false,
          isRetweeted: false,
          isBookmarked: false,
        };
        return {
          ...tweet,
          ...engagement,
        };
      }
    );

    const lastTweet = resultTweets[resultTweets.length - 1];
    const nextCursor =
      hasMore && lastTweet ? encodeCursor(lastTweet.createdAt) : null;

    return { tweets: tweetsWithEngagement, nextCursor, hasMore };
  },

  async getTweetReplies(
    tweetId: string,
    currentUserId: string | undefined,
    limit: number,
    cursor?: string
  ): Promise<{
    tweets: TweetWithEngagement[];
    nextCursor: string | null;
    hasMore: boolean;
  }> {
    // Verify tweet exists
    const tweet = await tweetRepository.findById(tweetId);
    if (!tweet) {
      throw new NotFoundError("Tweet");
    }

    let cursorDate: Date | undefined;
    if (cursor) {
      cursorDate = decodeCursor(cursor);
    }

    const replies = await tweetRepository.getReplies(
      tweetId,
      limit,
      cursorDate
    );
    const hasMore = replies.length > limit;
    const resultReplies = hasMore ? replies.slice(0, limit) : replies;

    // Get engagement status if user is logged in
    let engagementMap = new Map<
      string,
      { isLiked: boolean; isRetweeted: boolean; isBookmarked: boolean }
    >();
    if (currentUserId && resultReplies.length > 0) {
      const tweetIds = resultReplies.map((t) => t.id);
      engagementMap = await tweetRepository.getEngagementStatus(
        currentUserId,
        tweetIds
      );
    }

    const tweetsWithEngagement: TweetWithEngagement[] = resultReplies.map(
      (tweet) => {
        const engagement = engagementMap.get(tweet.id) || {
          isLiked: false,
          isRetweeted: false,
          isBookmarked: false,
        };
        return {
          ...tweet,
          ...engagement,
        };
      }
    );

    const lastReply = resultReplies[resultReplies.length - 1];
    const nextCursor =
      hasMore && lastReply ? encodeCursor(lastReply.createdAt) : null;

    return { tweets: tweetsWithEngagement, nextCursor, hasMore };
  },

  // For internal use by timeline service
  async getTweetsByIds(
    tweetIds: string[],
    currentUserId?: string
  ): Promise<TweetWithEngagement[]> {
    if (tweetIds.length === 0) return [];

    // Try cache first
    const cachedTweets = await tweetCache.getMultiple(tweetIds);
    const missingIds = tweetIds.filter((id) => !cachedTweets.has(id));

    // Fetch missing from database
    let dbTweets: TweetWithAuthor[] = [];
    if (missingIds.length > 0) {
      dbTweets = await tweetRepository.findMultipleByIds(missingIds);

      // Cache fetched tweets
      if (dbTweets.length > 0) {
        await tweetCache.setMultiple(dbTweets);
      }
    }

    // Combine results
    const dbTweetsMap = new Map(dbTweets.map((t) => [t.id, t]));
    const allTweets = tweetIds
      .map((id) => cachedTweets.get(id) || dbTweetsMap.get(id))
      .filter((t): t is TweetWithAuthor => t !== undefined);

    // Get engagement status if user is logged in
    let engagementMap = new Map<
      string,
      { isLiked: boolean; isRetweeted: boolean; isBookmarked: boolean }
    >();
    if (currentUserId && allTweets.length > 0) {
      const ids = allTweets.map((t) => t.id);
      engagementMap = await tweetRepository.getEngagementStatus(
        currentUserId,
        ids
      );
    }

    return allTweets.map((tweet) => {
      const engagement = engagementMap.get(tweet.id) || {
        isLiked: false,
        isRetweeted: false,
        isBookmarked: false,
      };
      return {
        ...tweet,
        ...engagement,
      };
    });
  },
};
