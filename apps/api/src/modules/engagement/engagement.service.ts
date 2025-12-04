import { engagementRepository } from "./engagement.repository";
import { tweetCache } from "../tweets/tweet.cache";
import { tweetService } from "../tweets/tweet.service";
import {
  LikeResult,
  RetweetResult,
  BookmarkResult,
  EngagementStatus,
} from "./engagement.types";
import { TweetWithEngagement } from "../tweets/tweet.types";
import { NotFoundError, BadRequestError } from "../../shared/errors/base.error";
import { sendMessage, KAFKA_TOPICS } from "../../config/kafka";
import { TweetLikedEvent, TweetRetweetedEvent } from "@twitter/shared-types";
import { decodeCursor, encodeCursor } from "@twitter/shared-utils";

export const engagementService = {
  // ==================== LIKES ====================

  async likeTweet(userId: string, tweetId: string): Promise<LikeResult> {
    // Verify tweet exists and get author
    const tweetInfo = await engagementRepository.getTweetInfo(tweetId);
    if (!tweetInfo) {
      throw new NotFoundError("Tweet");
    }

    // Can't like your own tweet? (optional - Twitter allows it)
    // if (tweetInfo.user_id === userId) {
    //   throw new BadRequestError('You cannot like your own tweet');
    // }

    // Check if already liked
    const alreadyLiked = await engagementRepository.isLiked(userId, tweetId);
    if (alreadyLiked) {
      return {
        success: false,
        isLiked: true,
        likeCount: tweetInfo.like_count,
      };
    }

    // Create like
    const liked = await engagementRepository.like(userId, tweetId);
    if (!liked) {
      return {
        success: false,
        isLiked: false,
        likeCount: tweetInfo.like_count,
      };
    }

    // Update cache
    await tweetCache.updateEngagementCounts(tweetId, "likeCount", 1);

    // Get user info for event
    const userInfo = await engagementRepository.getUserInfo(userId);

    // Emit Kafka event for notification (only if not liking own tweet)
    if (tweetInfo.user_id !== userId && userInfo) {
      const event: TweetLikedEvent = {
        tweetId,
        userId,
        tweetAuthorId: tweetInfo.user_id,
        likerUsername: userInfo.username,
      };
      await sendMessage(KAFKA_TOPICS.TWEETS_LIKED, tweetInfo.user_id, event);
    }

    // Get updated count
    const likeCount = await engagementRepository.getLikeCount(tweetId);

    return {
      success: true,
      isLiked: true,
      likeCount,
    };
  },

  async unlikeTweet(userId: string, tweetId: string): Promise<LikeResult> {
    // Verify tweet exists
    const tweetInfo = await engagementRepository.getTweetInfo(tweetId);
    if (!tweetInfo) {
      throw new NotFoundError("Tweet");
    }

    // Check if liked
    const isLiked = await engagementRepository.isLiked(userId, tweetId);
    if (!isLiked) {
      return {
        success: false,
        isLiked: false,
        likeCount: tweetInfo.like_count,
      };
    }

    // Remove like
    const unliked = await engagementRepository.unlike(userId, tweetId);
    if (!unliked) {
      return {
        success: false,
        isLiked: true,
        likeCount: tweetInfo.like_count,
      };
    }

    // Update cache
    await tweetCache.updateEngagementCounts(tweetId, "likeCount", -1);

    // Get updated count
    const likeCount = await engagementRepository.getLikeCount(tweetId);

    return {
      success: true,
      isLiked: false,
      likeCount,
    };
  },

  async getUserLikedTweets(
    userId: string,
    currentUserId: string | undefined,
    limit: number,
    cursor?: string
  ): Promise<{
    tweets: TweetWithEngagement[];
    nextCursor: string | null;
    hasMore: boolean;
  }> {
    let cursorDate: Date | undefined;
    if (cursor) {
      cursorDate = decodeCursor(cursor);
    }

    const likes = await engagementRepository.getUserLikes(
      userId,
      limit,
      cursorDate
    );
    const hasMore = likes.length > limit;
    const resultLikes = hasMore ? likes.slice(0, limit) : likes;

    // Get full tweet data
    const tweetIds = resultLikes.map((l) => l.tweet_id);
    const tweets = await tweetService.getTweetsByIds(tweetIds, currentUserId);

    // Maintain order from likes
    const tweetMap = new Map(tweets.map((t) => [t.id, t]));
    const orderedTweets = tweetIds
      .map((id) => tweetMap.get(id))
      .filter((t): t is TweetWithEngagement => t !== undefined);

    const lastLike = resultLikes[resultLikes.length - 1];
    const nextCursor =
      hasMore && lastLike ? encodeCursor(lastLike.created_at) : null;

    return { tweets: orderedTweets, nextCursor, hasMore };
  },

  async getTweetLikers(
    tweetId: string,
    limit: number,
    cursor?: string
  ): Promise<{
    users: Array<{
      id: string;
      username: string;
      displayName: string;
      avatarUrl: string | null;
      isVerified: boolean;
    }>;
    nextCursor: string | null;
    hasMore: boolean;
  }> {
    // Verify tweet exists
    const tweetInfo = await engagementRepository.getTweetInfo(tweetId);
    if (!tweetInfo) {
      throw new NotFoundError("Tweet");
    }

    let cursorDate: Date | undefined;
    if (cursor) {
      cursorDate = decodeCursor(cursor);
    }

    const likers = await engagementRepository.getTweetLikers(
      tweetId,
      limit,
      cursorDate
    );
    const hasMore = likers.length > limit;
    const resultLikers = hasMore ? likers.slice(0, limit) : likers;

    const users = resultLikers.map((row) => ({
      id: row.id,
      username: row.username,
      displayName: row.display_name,
      avatarUrl: row.avatar_url,
      isVerified: row.is_verified,
    }));

    const lastLiker = resultLikers[resultLikers.length - 1];
    const nextCursor =
      hasMore && lastLiker ? encodeCursor(lastLiker.created_at) : null;

    return { users, nextCursor, hasMore };
  },

  // ==================== RETWEETS ====================

  async retweetTweet(userId: string, tweetId: string): Promise<RetweetResult> {
    // Verify tweet exists
    const tweetInfo = await engagementRepository.getTweetInfo(tweetId);
    if (!tweetInfo) {
      throw new NotFoundError("Tweet");
    }

    // Can't retweet your own tweet? (optional)
    // if (tweetInfo.user_id === userId) {
    //   throw new BadRequestError('You cannot retweet your own tweet');
    // }

    // Check if already retweeted
    const alreadyRetweeted = await engagementRepository.isRetweeted(
      userId,
      tweetId
    );
    if (alreadyRetweeted) {
      return {
        success: false,
        isRetweeted: true,
        retweetCount: tweetInfo.retweet_count,
      };
    }

    // Create retweet
    const retweeted = await engagementRepository.retweet(userId, tweetId);
    if (!retweeted) {
      return {
        success: false,
        isRetweeted: false,
        retweetCount: tweetInfo.retweet_count,
      };
    }

    // Update cache
    await tweetCache.updateEngagementCounts(tweetId, "retweetCount", 1);

    // Get user info for event
    const userInfo = await engagementRepository.getUserInfo(userId);

    // Emit Kafka event for notification
    if (tweetInfo.user_id !== userId && userInfo) {
      const event: TweetRetweetedEvent = {
        tweetId,
        userId,
        tweetAuthorId: tweetInfo.user_id,
        retweeterUsername: userInfo.username,
      };
      await sendMessage(
        KAFKA_TOPICS.TWEETS_RETWEETED,
        tweetInfo.user_id,
        event
      );
    }

    // Get updated count
    const retweetCount = await engagementRepository.getRetweetCount(tweetId);

    return {
      success: true,
      isRetweeted: true,
      retweetCount,
    };
  },

  async unretweetTweet(
    userId: string,
    tweetId: string
  ): Promise<RetweetResult> {
    // Verify tweet exists
    const tweetInfo = await engagementRepository.getTweetInfo(tweetId);
    if (!tweetInfo) {
      throw new NotFoundError("Tweet");
    }

    // Check if retweeted
    const isRetweeted = await engagementRepository.isRetweeted(userId, tweetId);
    if (!isRetweeted) {
      return {
        success: false,
        isRetweeted: false,
        retweetCount: tweetInfo.retweet_count,
      };
    }

    // Remove retweet
    const unretweeted = await engagementRepository.unretweet(userId, tweetId);
    if (!unretweeted) {
      return {
        success: false,
        isRetweeted: true,
        retweetCount: tweetInfo.retweet_count,
      };
    }

    // Update cache
    await tweetCache.updateEngagementCounts(tweetId, "retweetCount", -1);

    // Get updated count
    const retweetCount = await engagementRepository.getRetweetCount(tweetId);

    return {
      success: true,
      isRetweeted: false,
      retweetCount,
    };
  },

  async getTweetRetweeters(
    tweetId: string,
    limit: number,
    cursor?: string
  ): Promise<{
    users: Array<{
      id: string;
      username: string;
      displayName: string;
      avatarUrl: string | null;
      isVerified: boolean;
    }>;
    nextCursor: string | null;
    hasMore: boolean;
  }> {
    // Verify tweet exists
    const tweetInfo = await engagementRepository.getTweetInfo(tweetId);
    if (!tweetInfo) {
      throw new NotFoundError("Tweet");
    }

    let cursorDate: Date | undefined;
    if (cursor) {
      cursorDate = decodeCursor(cursor);
    }

    const retweeters = await engagementRepository.getTweetRetweeters(
      tweetId,
      limit,
      cursorDate
    );
    const hasMore = retweeters.length > limit;
    const resultRetweeters = hasMore ? retweeters.slice(0, limit) : retweeters;

    const users = resultRetweeters.map((row) => ({
      id: row.id,
      username: row.username,
      displayName: row.display_name,
      avatarUrl: row.avatar_url,
      isVerified: row.is_verified,
    }));

    const lastRetweeter = resultRetweeters[resultRetweeters.length - 1];
    const nextCursor =
      hasMore && lastRetweeter ? encodeCursor(lastRetweeter.created_at) : null;

    return { users, nextCursor, hasMore };
  },

  // ==================== BOOKMARKS ====================

  async bookmarkTweet(
    userId: string,
    tweetId: string
  ): Promise<BookmarkResult> {
    // Verify tweet exists
    const tweetInfo = await engagementRepository.getTweetInfo(tweetId);
    if (!tweetInfo) {
      throw new NotFoundError("Tweet");
    }

    // Check if already bookmarked
    const alreadyBookmarked = await engagementRepository.isBookmarked(
      userId,
      tweetId
    );
    if (alreadyBookmarked) {
      return {
        success: false,
        isBookmarked: true,
      };
    }

    // Create bookmark
    const bookmarked = await engagementRepository.bookmark(userId, tweetId);

    return {
      success: bookmarked,
      isBookmarked: bookmarked || alreadyBookmarked,
    };
  },

  async unbookmarkTweet(
    userId: string,
    tweetId: string
  ): Promise<BookmarkResult> {
    // Verify tweet exists
    const tweetInfo = await engagementRepository.getTweetInfo(tweetId);
    if (!tweetInfo) {
      throw new NotFoundError("Tweet");
    }

    // Check if bookmarked
    const isBookmarked = await engagementRepository.isBookmarked(
      userId,
      tweetId
    );
    if (!isBookmarked) {
      return {
        success: false,
        isBookmarked: false,
      };
    }

    // Remove bookmark
    const unbookmarked = await engagementRepository.unbookmark(userId, tweetId);

    return {
      success: unbookmarked,
      isBookmarked: !unbookmarked,
    };
  },

  async getUserBookmarks(
    userId: string,
    limit: number,
    cursor?: string
  ): Promise<{
    tweets: TweetWithEngagement[];
    nextCursor: string | null;
    hasMore: boolean;
  }> {
    let cursorDate: Date | undefined;
    if (cursor) {
      cursorDate = decodeCursor(cursor);
    }

    const bookmarks = await engagementRepository.getUserBookmarks(
      userId,
      limit,
      cursorDate
    );
    const hasMore = bookmarks.length > limit;
    const resultBookmarks = hasMore ? bookmarks.slice(0, limit) : bookmarks;

    // Get full tweet data
    const tweetIds = resultBookmarks.map((b) => b.tweet_id);
    const tweets = await tweetService.getTweetsByIds(tweetIds, userId);

    // Maintain order from bookmarks
    const tweetMap = new Map(tweets.map((t) => [t.id, t]));
    const orderedTweets = tweetIds
      .map((id) => tweetMap.get(id))
      .filter((t): t is TweetWithEngagement => t !== undefined);

    const lastBookmark = resultBookmarks[resultBookmarks.length - 1];
    const nextCursor =
      hasMore && lastBookmark ? encodeCursor(lastBookmark.created_at) : null;

    return { tweets: orderedTweets, nextCursor, hasMore };
  },

  // ==================== HELPERS ====================

  async getEngagementStatus(
    userId: string,
    tweetId: string
  ): Promise<EngagementStatus> {
    const [isLiked, isRetweeted, isBookmarked] = await Promise.all([
      engagementRepository.isLiked(userId, tweetId),
      engagementRepository.isRetweeted(userId, tweetId),
      engagementRepository.isBookmarked(userId, tweetId),
    ]);

    return { isLiked, isRetweeted, isBookmarked };
  },
};
