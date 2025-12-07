import { esClient } from "../../config/elasticsearch";
import { INDICES } from "./search.index";
import {
  TweetSearchHit,
  UserSearchHit,
  TweetSearchOptions,
  UserSearchOptions,
  SearchResult,
} from "./search.types";
import { extractHashtags, extractMentions } from "@twitter/shared-utils";

interface EsHit<T> {
  _id: string;
  _score: number;
  _source: T;
}

interface EsSearchResponse<T> {
  took: number;
  hits: {
    total: { value: number } | number;
    hits: EsHit<T>[];
  };
}

export const searchRepository = {
  // ==================== TWEET INDEXING ====================

  async indexTweet(tweet: {
    id: string;
    userId: string;
    content: string;
    authorUsername: string;
    authorDisplayName: string;
    createdAt: Date;
  }): Promise<void> {
    const hashtags = extractHashtags(tweet.content);
    const mentions = extractMentions(tweet.content);

    await esClient.index(INDICES.TWEETS, tweet.id, {
      id: tweet.id,
      userId: tweet.userId,
      content: tweet.content,
      authorUsername: tweet.authorUsername,
      authorDisplayName: tweet.authorDisplayName,
      hashtags,
      mentions,
      createdAt: tweet.createdAt.toISOString(),
    });
  },

  async deleteTweet(tweetId: string): Promise<void> {
    await esClient.delete(INDICES.TWEETS, tweetId);
  },

  async searchTweets(
    options: TweetSearchOptions
  ): Promise<SearchResult<TweetSearchHit>> {
    const { query, limit, offset, userId, fromDate, toDate } = options;

    const must: object[] = [
      {
        multi_match: {
          query,
          fields: [
            "content^2",
            "authorUsername",
            "authorDisplayName",
            "hashtags",
          ],
          type: "best_fields",
          fuzziness: "AUTO",
        },
      },
    ];

    const filter: object[] = [];

    if (userId) {
      filter.push({ term: { userId } });
    }

    if (fromDate || toDate) {
      const range: { gte?: string; lte?: string } = {};
      if (fromDate) range.gte = fromDate.toISOString();
      if (toDate) range.lte = toDate.toISOString();
      filter.push({ range: { createdAt: range } });
    }

    const searchQuery = {
      bool: {
        must,
        filter: filter.length > 0 ? filter : undefined,
      },
    };

    const response = await esClient.search<
      EsSearchResponse<Omit<TweetSearchHit, "score">>
    >(INDICES.TWEETS, searchQuery, {
      from: offset,
      size: limit,
      sort: [{ _score: "desc" }, { createdAt: "desc" }],
    });

    const total =
      typeof response.hits.total === "number"
        ? response.hits.total
        : response.hits.total.value;

    const hits: TweetSearchHit[] = response.hits.hits.map((hit) => ({
      ...hit._source,
      score: hit._score,
    }));

    return {
      hits,
      total,
      took: response.took,
    };
  },

  async searchTweetsByHashtag(
    hashtag: string,
    limit: number,
    offset: number
  ): Promise<SearchResult<TweetSearchHit>> {
    const searchQuery = {
      bool: {
        filter: [{ term: { hashtags: hashtag.toLowerCase() } }],
      },
    };

    const response = await esClient.search<
      EsSearchResponse<Omit<TweetSearchHit, "score">>
    >(INDICES.TWEETS, searchQuery, {
      from: offset,
      size: limit,
      sort: [{ createdAt: "desc" }],
    });

    const total =
      typeof response.hits.total === "number"
        ? response.hits.total
        : response.hits.total.value;

    const hits: TweetSearchHit[] = response.hits.hits.map((hit) => ({
      ...hit._source,
      score: hit._score || 1,
    }));

    return {
      hits,
      total,
      took: response.took,
    };
  },

  // ==================== USER INDEXING ====================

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
    await esClient.index(INDICES.USERS, user.id, {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      bio: user.bio,
      avatarUrl: user.avatarUrl,
      isVerified: user.isVerified,
      followerCount: user.followerCount,
      createdAt: user.createdAt.toISOString(),
    });
  },

  async updateUser(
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
    await esClient.update(INDICES.USERS, userId, updates);
  },

  async deleteUser(userId: string): Promise<void> {
    await esClient.delete(INDICES.USERS, userId);
  },

  async searchUsers(
    options: UserSearchOptions
  ): Promise<SearchResult<UserSearchHit>> {
    const { query, limit, offset } = options;

    const searchQuery = {
      bool: {
        should: [
          {
            multi_match: {
              query,
              fields: [
                "username.autocomplete^3",
                "username^2",
                "displayName.autocomplete^2",
                "displayName",
                "bio",
              ],
              type: "best_fields",
              fuzziness: "AUTO",
            },
          },
          {
            prefix: {
              "username.keyword": {
                value: query.toLowerCase(),
                boost: 4,
              },
            },
          },
        ],
        minimum_should_match: 1,
      },
    };

    const response = await esClient.search<
      EsSearchResponse<Omit<UserSearchHit, "score">>
    >(INDICES.USERS, searchQuery, {
      from: offset,
      size: limit,
      sort: [{ _score: "desc" }, { followerCount: "desc" }],
    });

    const total =
      typeof response.hits.total === "number"
        ? response.hits.total
        : response.hits.total.value;

    const hits: UserSearchHit[] = response.hits.hits.map((hit) => ({
      ...hit._source,
      score: hit._score,
    }));

    return {
      hits,
      total,
      took: response.took,
    };
  },

  // ==================== TRENDING ====================

  async getTrendingHashtags(
    limit: number = 10
  ): Promise<Array<{ tag: string; count: number }>> {
    const searchQuery = {
      match_all: {},
    };

    const aggs = {
      trending_hashtags: {
        terms: {
          field: "hashtags",
          size: limit,
        },
      },
    };

    const response = await esClient.searchWithAggs<{
      aggregations: {
        trending_hashtags: {
          buckets: Array<{ key: string; doc_count: number }>;
        };
      };
    }>(INDICES.TWEETS, searchQuery, aggs, {
      size: 0,
      query: {
        range: {
          createdAt: {
            gte: "now-24h",
          },
        },
      },
    });

    if (!response.aggregations?.trending_hashtags?.buckets) {
      return [];
    }

    return response.aggregations.trending_hashtags.buckets.map((bucket) => ({
      tag: bucket.key,
      count: bucket.doc_count,
    }));
  },
};
