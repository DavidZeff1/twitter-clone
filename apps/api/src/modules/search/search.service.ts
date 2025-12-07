import { searchRepository } from "./search.repository";
import { tweetService } from "../tweets/tweet.service";
import {
  SearchResult,
  TweetSearchHit,
  UserSearchHit,
  TweetSearchOptions,
  UserSearchOptions,
} from "./search.types";
import { TweetWithEngagement } from "../tweets/tweet.types";

export const searchService = {
  async searchTweets(
    query: string,
    currentUserId: string | undefined,
    limit: number = 20,
    offset: number = 0,
    options: { userId?: string; fromDate?: Date; toDate?: Date } = {}
  ): Promise<{
    tweets: TweetWithEngagement[];
    total: number;
    took: number;
  }> {
    const searchResult = await searchRepository.searchTweets({
      query,
      limit,
      offset,
      ...options,
    });

    if (searchResult.hits.length === 0) {
      return { tweets: [], total: 0, took: searchResult.took };
    }

    // Get full tweet data with engagement
    const tweetIds = searchResult.hits.map((hit) => hit.id);
    const tweets = await tweetService.getTweetsByIds(tweetIds, currentUserId);

    // Maintain search order
    const tweetMap = new Map(tweets.map((t) => [t.id, t]));
    const orderedTweets = tweetIds
      .map((id) => tweetMap.get(id))
      .filter((t): t is TweetWithEngagement => t !== undefined);

    return {
      tweets: orderedTweets,
      total: searchResult.total,
      took: searchResult.took,
    };
  },

  async searchTweetsByHashtag(
    hashtag: string,
    currentUserId: string | undefined,
    limit: number = 20,
    offset: number = 0
  ): Promise<{
    tweets: TweetWithEngagement[];
    total: number;
    took: number;
  }> {
    // Remove # if present
    const cleanHashtag = hashtag.replace(/^#/, "");

    const searchResult = await searchRepository.searchTweetsByHashtag(
      cleanHashtag,
      limit,
      offset
    );

    if (searchResult.hits.length === 0) {
      return { tweets: [], total: 0, took: searchResult.took };
    }

    // Get full tweet data
    const tweetIds = searchResult.hits.map((hit) => hit.id);
    const tweets = await tweetService.getTweetsByIds(tweetIds, currentUserId);

    const tweetMap = new Map(tweets.map((t) => [t.id, t]));
    const orderedTweets = tweetIds
      .map((id) => tweetMap.get(id))
      .filter((t): t is TweetWithEngagement => t !== undefined);

    return {
      tweets: orderedTweets,
      total: searchResult.total,
      took: searchResult.took,
    };
  },

  async searchUsers(
    query: string,
    limit: number = 20,
    offset: number = 0
  ): Promise<SearchResult<UserSearchHit>> {
    return searchRepository.searchUsers({
      query,
      limit,
      offset,
    });
  },

  async getTrendingHashtags(
    limit: number = 10
  ): Promise<Array<{ tag: string; count: number }>> {
    return searchRepository.getTrendingHashtags(limit);
  },

  // Index operations (called from other services or workers)
  async indexTweet(tweet: {
    id: string;
    userId: string;
    content: string;
    authorUsername: string;
    authorDisplayName: string;
    createdAt: Date;
  }): Promise<void> {
    try {
      await searchRepository.indexTweet(tweet);
    } catch (error) {
      console.error("[Search] Failed to index tweet:", error);
    }
  },

  async deleteTweet(tweetId: string): Promise<void> {
    try {
      await searchRepository.deleteTweet(tweetId);
    } catch (error) {
      console.error("[Search] Failed to delete tweet from index:", error);
    }
  },

  async indexUser(user: {
    id: string;
    username: string;
    displayName: string;
    bio: string | null;
    avatarUrl: string | null;
    isVerified: boolean;
    followerCount: number;
    createdAt: Date;
  }): Promise<void> {
    try {
      await searchRepository.indexUser(user);
    } catch (error) {
      console.error("[Search] Failed to index user:", error);
    }
  },

  async updateUserIndex(
    userId: string,
    updates: Partial<{
      username: string;
      displayName: string;
      bio: string | null;
      avatarUrl: string | null;
      isVerified: boolean;
      followerCount: number;
    }>
  ): Promise<void> {
    try {
      await searchRepository.updateUser(userId, updates);
    } catch (error) {
      console.error("[Search] Failed to update user in index:", error);
    }
  },
};
