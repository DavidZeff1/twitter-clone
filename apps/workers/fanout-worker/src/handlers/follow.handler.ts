import { FollowCreatedEvent, FollowDeletedEvent } from "@twitter/shared-types";
import { fanoutService } from "../services/fanout.service";
import { config } from "../config";

export async function handleFollowCreated(
  event: FollowCreatedEvent
): Promise<void> {
  const { followerId, followingId } = event;

  console.log(`[FollowCreated] User ${followerId} followed ${followingId}`);

  const startTime = Date.now();

  // Invalidate follower cache for the followed user
  await fanoutService.invalidateFollowerCache(followingId);

  // Check if followed user is a celebrity
  const isCelebrity = await fanoutService.isUserCelebrity(followingId);

  if (isCelebrity) {
    // Don't backfill for celebrities - their tweets are fetched on read
    console.log(
      `[FollowCreated] Followed celebrity ${followingId}, no backfill needed`
    );
    return;
  }

  // Backfill follower's timeline with recent tweets from followed user
  const recentTweets = await fanoutService.getRecentTweets(
    followingId,
    config.fanout.backfillTweetCount
  );

  if (recentTweets.length === 0) {
    console.log(`[FollowCreated] No tweets to backfill from ${followingId}`);
    return;
  }

  // Get existing timeline
  const existingTimeline = await fanoutService.getExistingTimeline(followerId);

  // Merge tweet IDs (remove duplicates)
  const allTweetIds = [...new Set([...recentTweets, ...existingTimeline])];

  // Get timestamps for sorting
  const timestamps = await fanoutService.getTweetTimestamps(allTweetIds);

  // Sort by timestamp (newest first)
  allTweetIds.sort((a, b) => {
    const timeA = timestamps.get(a) || 0;
    const timeB = timestamps.get(b) || 0;
    return timeB - timeA;
  });

  // Trim to max length
  const trimmedIds = allTweetIds.slice(0, config.fanout.timelineMaxLength);

  // Rebuild timeline
  await fanoutService.rebuildTimeline(followerId, trimmedIds);

  const duration = Date.now() - startTime;
  console.log(
    `[FollowCreated] Backfilled ${recentTweets.length} tweets to ${followerId}'s timeline in ${duration}ms`
  );
}

export async function handleFollowDeleted(
  event: FollowDeletedEvent
): Promise<void> {
  const { followerId, followingId } = event;

  console.log(`[FollowDeleted] User ${followerId} unfollowed ${followingId}`);

  const startTime = Date.now();

  // Invalidate follower cache
  await fanoutService.invalidateFollowerCache(followingId);

  // Get tweets from unfollowed user that might be in timeline
  const tweetsToRemove = await fanoutService.getRecentTweets(followingId, 100);

  if (tweetsToRemove.length === 0) {
    console.log(`[FollowDeleted] No tweets to remove for unfollow`);
    return;
  }

  // Remove unfollowed user's tweets from follower's timeline
  // We do this one by one since LREM is per-value
  const pipeline = (await import("../services/redis.service")).redis.pipeline();
  const timelineKey = `timeline:${followerId}`;

  for (const tweetId of tweetsToRemove) {
    pipeline.lrem(timelineKey, 0, tweetId);
  }

  await pipeline.exec();

  const duration = Date.now() - startTime;
  console.log(
    `[FollowDeleted] Removed up to ${tweetsToRemove.length} tweets from ${followerId}'s timeline in ${duration}ms`
  );
}
