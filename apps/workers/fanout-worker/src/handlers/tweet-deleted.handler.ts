import { TweetDeletedEvent } from "@twitter/shared-types";
import { fanoutService } from "../services/fanout.service";
import { config } from "../config";

export async function handleTweetDeleted(
  event: TweetDeletedEvent
): Promise<void> {
  const { tweetId, userId, followerCount, isCelebrity } = event;

  console.log(`[TweetDeleted] Processing deletion of tweet ${tweetId}`);

  const startTime = Date.now();

  // Remove from celebrity tweets if applicable
  if (isCelebrity || followerCount >= config.fanout.celebrityThreshold) {
    await fanoutService.removeFromCelebrityTweets(userId, tweetId);
  }

  // Remove from all follower timelines
  // For deleted tweets, we always try to remove from all timelines
  // since we don't know exactly where it was fan-out to
  let processedCount = 0;
  let offset = 0;

  while (true) {
    const batch = await fanoutService.getFollowerBatch(userId, offset);

    if (batch.followerIds.length === 0) break;

    await fanoutService.removeFromTimelines(batch.followerIds, tweetId);
    processedCount += batch.followerIds.length;

    if (!batch.hasMore) break;
    offset = batch.offset;
  }

  const duration = Date.now() - startTime;
  console.log(
    `[TweetDeleted] Removed tweet ${tweetId} from ${processedCount} timelines in ${duration}ms`
  );
}
