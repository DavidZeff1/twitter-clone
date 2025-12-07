import { TweetCreatedEvent } from "@twitter/shared-types";
import { fanoutService } from "../services/fanout.service";
import { config } from "../config";

export async function handleTweetCreated(
  event: TweetCreatedEvent
): Promise<void> {
  const { tweetId, userId, followerCount, isCelebrity } = event;

  console.log(
    `[TweetCreated] Processing tweet ${tweetId} from user ${userId} (followers: ${followerCount}, celebrity: ${isCelebrity})`
  );

  const startTime = Date.now();

  // Strategy based on follower count
  if (isCelebrity || followerCount >= config.fanout.celebrityThreshold) {
    // Celebrity: No fan-out, store in celebrity_tweets for fan-out on read
    await handleCelebrityTweet(tweetId, userId);
  } else if (followerCount >= config.fanout.influencerThreshold) {
    // Influencer: Partial fan-out + celebrity storage
    await handleInfluencerTweet(tweetId, userId, followerCount);
  } else {
    // Regular user: Full fan-out to all followers
    await handleRegularTweet(tweetId, userId, followerCount);
  }

  const duration = Date.now() - startTime;
  console.log(`[TweetCreated] Completed tweet ${tweetId} in ${duration}ms`);
}

async function handleCelebrityTweet(
  tweetId: string,
  userId: string
): Promise<void> {
  // Only store in celebrity tweets - followers will pull on read
  await fanoutService.addToCelebrityTweets(userId, tweetId);
  console.log(`[TweetCreated] Stored celebrity tweet ${tweetId} (no fan-out)`);
}

async function handleInfluencerTweet(
  tweetId: string,
  userId: string,
  followerCount: number
): Promise<void> {
  // Store in celebrity tweets for backup
  await fanoutService.addToCelebrityTweets(userId, tweetId);

  // Partial fan-out to active followers (simplified: just do first 10%)
  const targetCount = Math.ceil(followerCount * 0.1);
  let processedCount = 0;
  let offset = 0;

  while (processedCount < targetCount) {
    const batch = await fanoutService.getFollowerBatch(userId, offset);

    if (batch.followerIds.length === 0) break;

    // Only take what we need
    const needed = targetCount - processedCount;
    const toProcess = batch.followerIds.slice(0, needed);

    await fanoutService.pushToTimelines(toProcess, tweetId);
    processedCount += toProcess.length;

    if (!batch.hasMore || processedCount >= targetCount) break;
    offset = batch.offset;
  }

  console.log(
    `[TweetCreated] Influencer partial fan-out: ${processedCount}/${followerCount} followers`
  );
}

async function handleRegularTweet(
  tweetId: string,
  userId: string,
  followerCount: number
): Promise<void> {
  // Full fan-out to all followers
  let processedCount = 0;
  let offset = 0;
  const batchPromises: Promise<number>[] = [];

  while (true) {
    // Fetch multiple batches concurrently for speed
    const batchFetches: Promise<{
      followerIds: string[];
      offset: number;
      hasMore: boolean;
    }>[] = [];

    for (let i = 0; i < config.fanout.concurrency; i++) {
      batchFetches.push(
        fanoutService.getFollowerBatch(
          userId,
          offset + i * config.fanout.batchSize
        )
      );
    }

    const batches = await Promise.all(batchFetches);
    let anyHasMore = false;

    for (const batch of batches) {
      if (batch.followerIds.length > 0) {
        batchPromises.push(
          fanoutService.pushToTimelines(batch.followerIds, tweetId)
        );
        processedCount += batch.followerIds.length;
      }
      if (batch.hasMore) {
        anyHasMore = true;
      }
    }

    // Wait for this round of pushes to complete
    await Promise.all(batchPromises);
    batchPromises.length = 0;

    if (!anyHasMore) break;
    offset += config.fanout.concurrency * config.fanout.batchSize;

    // Safety check to prevent infinite loops
    if (offset > followerCount + config.fanout.batchSize) break;
  }

  console.log(`[TweetCreated] Full fan-out: ${processedCount} followers`);
}
