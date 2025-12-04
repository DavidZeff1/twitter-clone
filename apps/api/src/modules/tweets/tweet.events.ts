import { sendMessage, KAFKA_TOPICS } from "../../config/kafka";
import { TweetCreatedEvent, TweetDeletedEvent } from "@twitter/shared-types";
import { Tweet, TweetAuthorInfo } from "./tweet.types";

export const tweetEvents = {
  async emitTweetCreated(tweet: Tweet, author: TweetAuthorInfo): Promise<void> {
    const event: TweetCreatedEvent = {
      tweetId: tweet.id,
      userId: tweet.userId,
      content: tweet.content,
      replyToId: tweet.replyToId,
      quoteTweetId: tweet.quoteTweetId,
      followerCount: author.followerCount,
      isCelebrity: author.isCelebrity,
      createdAt: tweet.createdAt.toISOString(),
      authorUsername: author.username,
      authorDisplayName: author.displayName,
      authorAvatarUrl: author.avatarUrl,
    };

    // Key by userId for partitioning - all tweets from same user go to same partition
    await sendMessage(KAFKA_TOPICS.TWEETS_CREATED, tweet.userId, event);

    // Also emit for search indexing
    await sendMessage(KAFKA_TOPICS.SEARCH_INDEX_TWEET, tweet.id, {
      tweetId: tweet.id,
      userId: tweet.userId,
      content: tweet.content,
      authorUsername: author.username,
      authorDisplayName: author.displayName,
      createdAt: tweet.createdAt.toISOString(),
    });
  },

  async emitTweetDeleted(
    tweetId: string,
    userId: string,
    followerCount: number,
    isCelebrity: boolean
  ): Promise<void> {
    const event: TweetDeletedEvent = {
      tweetId,
      userId,
      followerCount,
      isCelebrity,
    };

    await sendMessage(KAFKA_TOPICS.TWEETS_DELETED, userId, event);
  },
};
