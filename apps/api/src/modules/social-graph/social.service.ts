import { socialRepository } from "./social.repository";
import { socialCache } from "./social.cache";
import { FollowerUser, FollowResult, FollowStats } from "./social.types";
import { NotFoundError, BadRequestError } from "../../shared/errors/base.error";
import { sendMessage, KAFKA_TOPICS } from "../../config/kafka";
import { FollowCreatedEvent, FollowDeletedEvent } from "@twitter/shared-types";
import { decodeCursor, encodeCursor } from "@twitter/shared-utils";

export const socialService = {
  async follow(followerId: string, followingId: string): Promise<FollowResult> {
    // Can't follow yourself
    if (followerId === followingId) {
      throw new BadRequestError("You cannot follow yourself");
    }

    // Get target user info for Kafka event
    const targetUser = await socialRepository.getUserInfo(followingId);
    if (!targetUser) {
      throw new NotFoundError("User");
    }

    // Get follower info for Kafka event
    const followerUser = await socialRepository.getUserInfo(followerId);
    if (!followerUser) {
      throw new NotFoundError("User");
    }

    // Create follow relationship
    const follow = await socialRepository.follow(followerId, followingId);

    if (!follow) {
      // Already following
      const stats = await socialRepository.getFollowStats(followingId);
      return {
        success: false,
        isFollowing: true,
        followerCount: stats?.followerCount || 0,
      };
    }

    // Update caches
    await Promise.all([
      socialCache.addFollower(followingId, followerId),
      socialCache.addFollowing(followerId, followingId),
    ]);

    // If followed user is a celebrity, update that cache too
    if (targetUser.isCelebrity) {
      await socialCache.addFollowingCelebrity(followerId, followingId);
    }

    // Emit Kafka event for fan-out worker
    const event: FollowCreatedEvent = {
      followerId,
      followingId,
      followerUsername: followerUser.username,
    };
    await sendMessage(KAFKA_TOPICS.FOLLOWS_CREATED, followingId, event);

    // Get updated stats
    const stats = await socialRepository.getFollowStats(followingId);

    return {
      success: true,
      isFollowing: true,
      followerCount: stats?.followerCount || 0,
    };
  },

  async unfollow(
    followerId: string,
    followingId: string
  ): Promise<FollowResult> {
    // Can't unfollow yourself
    if (followerId === followingId) {
      throw new BadRequestError("You cannot unfollow yourself");
    }

    // Check if target exists
    const targetUser = await socialRepository.getUserInfo(followingId);
    if (!targetUser) {
      throw new NotFoundError("User");
    }

    // Remove follow relationship
    const unfollowed = await socialRepository.unfollow(followerId, followingId);

    if (!unfollowed) {
      // Wasn't following
      const stats = await socialRepository.getFollowStats(followingId);
      return {
        success: false,
        isFollowing: false,
        followerCount: stats?.followerCount || 0,
      };
    }

    // Update caches
    await Promise.all([
      socialCache.removeFollower(followingId, followerId),
      socialCache.removeFollowing(followerId, followingId),
      socialCache.removeFollowingCelebrity(followerId, followingId),
    ]);

    // Emit Kafka event for fan-out worker (to clean up timeline)
    const event: FollowDeletedEvent = {
      followerId,
      followingId,
    };
    await sendMessage(KAFKA_TOPICS.FOLLOWS_DELETED, followingId, event);

    // Get updated stats
    const stats = await socialRepository.getFollowStats(followingId);

    return {
      success: true,
      isFollowing: false,
      followerCount: stats?.followerCount || 0,
    };
  },

  async getFollowers(
    userId: string,
    currentUserId: string | undefined,
    limit: number,
    cursor?: string
  ): Promise<{
    users: FollowerUser[];
    nextCursor: string | null;
    hasMore: boolean;
  }> {
    let cursorDate: Date | undefined;

    if (cursor) {
      cursorDate = decodeCursor(cursor);
    }

    const rows = await socialRepository.getFollowers(userId, limit, cursorDate);
    const hasMore = rows.length > limit;
    const resultRows = hasMore ? rows.slice(0, limit) : rows;

    // Get relationship status for current user
    let relationships = new Map<
      string,
      { isFollowing: boolean; isFollowedBy: boolean }
    >();
    if (currentUserId) {
      const userIds = resultRows.map((r) => r.id);
      relationships = await socialRepository.getRelationships(
        currentUserId,
        userIds
      );
    }

    const users: FollowerUser[] = resultRows.map((row) => {
      const relation = relationships.get(row.id) || {
        isFollowing: false,
        isFollowedBy: false,
      };
      return {
        id: row.id,
        username: row.username,
        displayName: row.display_name,
        avatarUrl: row.avatar_url,
        bio: row.bio,
        isVerified: row.is_verified,
        followerCount: row.follower_count,
        isFollowing: relation.isFollowing,
        isFollowedBy: relation.isFollowedBy,
      };
    });

    const lastRow = resultRows[resultRows.length - 1];
    const nextCursor =
      hasMore && lastRow
        ? encodeCursor((lastRow as { created_at: Date }).created_at)
        : null;

    return { users, nextCursor, hasMore };
  },

  async getFollowing(
    userId: string,
    currentUserId: string | undefined,
    limit: number,
    cursor?: string
  ): Promise<{
    users: FollowerUser[];
    nextCursor: string | null;
    hasMore: boolean;
  }> {
    let cursorDate: Date | undefined;

    if (cursor) {
      cursorDate = decodeCursor(cursor);
    }

    const rows = await socialRepository.getFollowing(userId, limit, cursorDate);
    const hasMore = rows.length > limit;
    const resultRows = hasMore ? rows.slice(0, limit) : rows;

    // Get relationship status for current user
    let relationships = new Map<
      string,
      { isFollowing: boolean; isFollowedBy: boolean }
    >();
    if (currentUserId) {
      const userIds = resultRows.map((r) => r.id);
      relationships = await socialRepository.getRelationships(
        currentUserId,
        userIds
      );
    }

    const users: FollowerUser[] = resultRows.map((row) => {
      const relation = relationships.get(row.id) || {
        isFollowing: false,
        isFollowedBy: false,
      };
      return {
        id: row.id,
        username: row.username,
        displayName: row.display_name,
        avatarUrl: row.avatar_url,
        bio: row.bio,
        isVerified: row.is_verified,
        followerCount: row.follower_count,
        isFollowing: relation.isFollowing,
        isFollowedBy: relation.isFollowedBy,
      };
    });

    const lastRow = resultRows[resultRows.length - 1];
    const nextCursor =
      hasMore && lastRow
        ? encodeCursor((lastRow as { created_at: Date }).created_at)
        : null;

    return { users, nextCursor, hasMore };
  },

  async getFollowStats(userId: string): Promise<FollowStats> {
    const stats = await socialRepository.getFollowStats(userId);
    if (!stats) {
      throw new NotFoundError("User");
    }
    return stats;
  },

  async isFollowing(followerId: string, followingId: string): Promise<boolean> {
    return socialRepository.isFollowing(followerId, followingId);
  },

  async getMutualFollowers(
    currentUserId: string,
    targetUserId: string
  ): Promise<FollowerUser[]> {
    const rows = await socialRepository.getMutualFollowers(
      currentUserId,
      targetUserId,
      3
    );

    return rows.map((row) => ({
      id: row.id,
      username: row.username,
      displayName: row.display_name,
      avatarUrl: row.avatar_url,
      bio: row.bio,
      isVerified: row.is_verified,
      followerCount: row.follower_count,
      isFollowing: true, // By definition, mutual followers are followed by current user
      isFollowedBy: true,
    }));
  },

  // For internal use by timeline service
  async getFollowingCelebrityIds(userId: string): Promise<string[]> {
    // Try cache first
    const cached = await socialCache.getFollowingCelebrities(userId);
    if (cached) return cached;

    // Fetch from database
    const celebrityIds = await socialRepository.getFollowingCelebrityIds(
      userId
    );

    // Cache for next time
    await socialCache.setFollowingCelebrities(userId, celebrityIds);

    return celebrityIds;
  },

  // For internal use by fan-out worker
  async getFollowerIds(userId: string): Promise<string[]> {
    // Try cache first
    const cached = await socialCache.getFollowerIds(userId);
    if (cached) return cached;

    // Fetch all from database (for fan-out, we need all)
    const allFollowerIds: string[] = [];
    const batchSize = 1000;
    let offset = 0;

    while (true) {
      const batch = await socialRepository.getFollowerIds(
        userId,
        batchSize,
        offset
      );
      allFollowerIds.push(...batch);

      if (batch.length < batchSize) break;
      offset += batchSize;
    }

    // Cache for next time
    await socialCache.setFollowerIds(userId, allFollowerIds);

    return allFollowerIds;
  },
};
