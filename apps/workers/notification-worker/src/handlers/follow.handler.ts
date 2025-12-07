import { FollowCreatedEvent } from "@twitter/shared-types";
import { notificationService } from "../services/notification.service";

export async function handleFollowCreated(
  event: FollowCreatedEvent
): Promise<void> {
  const { followerId, followingId, followerUsername } = event;

  console.log(`[Follow] User ${followerUsername} followed ${followingId}`);

  // Get actor info
  const actor = await notificationService.getUserInfo(followerId);
  if (!actor) {
    console.error(`[Follow] Actor ${followerId} not found`);
    return;
  }

  // Create notification for the followed user
  const created = await notificationService.createNotification({
    userId: followingId,
    type: "follow",
    actorId: actor.id,
    actorUsername: actor.username,
    actorDisplayName: actor.display_name,
    actorAvatarUrl: actor.avatar_url,
  });

  if (created) {
    console.log(`[Follow] Created notification for ${followingId}`);
  }
}
