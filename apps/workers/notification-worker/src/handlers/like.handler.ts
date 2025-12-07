import { TweetLikedEvent } from "@twitter/shared-types";
import { notificationService } from "../services/notification.service";

export async function handleTweetLiked(event: TweetLikedEvent): Promise<void> {
  const { tweetId, userId, tweetAuthorId, likerUsername } = event;

  console.log(`[Like] User ${likerUsername} liked tweet ${tweetId}`);

  // Get actor info
  const actor = await notificationService.getUserInfo(userId);
  if (!actor) {
    console.error(`[Like] Actor ${userId} not found`);
    return;
  }

  // Get tweet info
  const tweet = await notificationService.getTweetInfo(tweetId);
  if (!tweet) {
    console.error(`[Like] Tweet ${tweetId} not found`);
    return;
  }

  // Create notification
  const created = await notificationService.createNotification({
    userId: tweetAuthorId,
    type: "like",
    actorId: actor.id,
    actorUsername: actor.username,
    actorDisplayName: actor.display_name,
    actorAvatarUrl: actor.avatar_url,
    tweetId: tweet.id,
    tweetContent: tweet.content.substring(0, 100),
  });

  if (created) {
    console.log(`[Like] Created notification for ${tweetAuthorId}`);
  }
}
