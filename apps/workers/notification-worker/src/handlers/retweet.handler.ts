import { TweetRetweetedEvent } from "@twitter/shared-types";
import { notificationService } from "../services/notification.service";

export async function handleTweetRetweeted(
  event: TweetRetweetedEvent
): Promise<void> {
  const { tweetId, userId, tweetAuthorId, retweeterUsername } = event;

  console.log(`[Retweet] User ${retweeterUsername} retweeted tweet ${tweetId}`);

  // Get actor info
  const actor = await notificationService.getUserInfo(userId);
  if (!actor) {
    console.error(`[Retweet] Actor ${userId} not found`);
    return;
  }

  // Get tweet info
  const tweet = await notificationService.getTweetInfo(tweetId);
  if (!tweet) {
    console.error(`[Retweet] Tweet ${tweetId} not found`);
    return;
  }

  // Create notification
  const created = await notificationService.createNotification({
    userId: tweetAuthorId,
    type: "retweet",
    actorId: actor.id,
    actorUsername: actor.username,
    actorDisplayName: actor.display_name,
    actorAvatarUrl: actor.avatar_url,
    tweetId: tweet.id,
    tweetContent: tweet.content.substring(0, 100),
  });

  if (created) {
    console.log(`[Retweet] Created notification for ${tweetAuthorId}`);
  }
}
