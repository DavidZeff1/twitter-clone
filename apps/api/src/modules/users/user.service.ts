import { userRepository } from "./user.repository";
import { userCache } from "./user.cache";
import {
  UserProfile,
  PublicUserProfile,
  UserProfileWithRelation,
  UpdateProfileInput,
  UserSearchResult,
} from "./user.types";
import { NotFoundError } from "../../shared/errors/base.error";
import { decodeCursor, encodeCursor } from "@twitter/shared-utils";
import { sendMessage, KAFKA_TOPICS } from "../../config/kafka";

export const userService = {
  async getProfileById(
    userId: string,
    currentUserId?: string
  ): Promise<UserProfileWithRelation | PublicUserProfile> {
    // Try cache first
    let profile = await userCache.getById(userId);

    if (!profile) {
      // Fetch from database
      const dbProfile = await userRepository.findPublicById(userId);
      if (!dbProfile) {
        throw new NotFoundError("User");
      }
      profile = dbProfile;

      // Cache for next time
      await userCache.set(profile);
    }

    // If we have a current user, get relationship status
    if (currentUserId && currentUserId !== userId) {
      const relationship = await userRepository.getRelationship(
        currentUserId,
        userId
      );
      return {
        ...profile,
        ...relationship,
      };
    }

    return profile;
  },

  async getProfileByUsername(
    username: string,
    currentUserId?: string
  ): Promise<UserProfileWithRelation | PublicUserProfile> {
    // Try cache first
    let profile = await userCache.getByUsername(username);

    if (!profile) {
      // Fetch from database
      const dbProfile = await userRepository.findPublicByUsername(username);
      if (!dbProfile) {
        throw new NotFoundError("User");
      }
      profile = dbProfile;

      // Cache for next time
      await userCache.set(profile);
    }

    // If we have a current user, get relationship status
    if (currentUserId && currentUserId !== profile.id) {
      const relationship = await userRepository.getRelationship(
        currentUserId,
        profile.id
      );
      return {
        ...profile,
        ...relationship,
      };
    }

    return profile;
  },

  async getOwnProfile(userId: string): Promise<UserProfile> {
    const profile = await userRepository.findById(userId);
    if (!profile) {
      throw new NotFoundError("User");
    }
    return profile;
  },

  async updateProfile(
    userId: string,
    data: UpdateProfileInput
  ): Promise<UserProfile> {
    // Get current profile to know the username for cache invalidation
    const currentProfile = await userRepository.findById(userId);
    if (!currentProfile) {
      throw new NotFoundError("User");
    }

    // Update in database
    const updated = await userRepository.updateProfile(userId, data);
    if (!updated) {
      throw new NotFoundError("User");
    }

    // Invalidate cache
    await userCache.invalidate(userId, currentProfile.username);

    // Emit user updated event for search indexing
    await sendMessage(KAFKA_TOPICS.SEARCH_INDEX_USER, userId, {
      userId,
      username: updated.username,
      displayName: updated.displayName,
      bio: updated.bio,
      avatarUrl: updated.avatarUrl,
      followerCount: updated.followerCount,
      isVerified: updated.isVerified,
      updatedAt: new Date().toISOString(),
    });

    return updated;
  },

  async searchUsers(
    searchQuery: string,
    limit: number,
    cursor?: string
  ): Promise<{
    users: UserSearchResult[];
    nextCursor: string | null;
    hasMore: boolean;
  }> {
    let cursorDate: Date | undefined;

    if (cursor) {
      cursorDate = decodeCursor(cursor);
    }

    const users = await userRepository.searchUsers(
      searchQuery,
      limit,
      cursorDate
    );

    const hasMore = users.length > limit;
    const resultUsers = hasMore ? users.slice(0, limit) : users;

    // For search results, we use a different cursor strategy since we sort by follower_count
    // We'll use the created_at of the last item as cursor
    const lastUser = resultUsers[resultUsers.length - 1];
    // We need to get the created_at from the full user data
    let nextCursor: string | null = null;

    if (hasMore && lastUser) {
      // For simplicity, we'll refetch to get created_at
      const fullUser = await userRepository.findPublicById(lastUser.id);
      if (fullUser) {
        nextCursor = encodeCursor(fullUser.createdAt);
      }
    }

    return {
      users: resultUsers,
      nextCursor,
      hasMore,
    };
  },

  async getSuggestedUsers(currentUserId: string): Promise<UserSearchResult[]> {
    return userRepository.getSuggestedUsers(currentUserId, 5);
  },

  async getUsersByIds(userIds: string[]): Promise<PublicUserProfile[]> {
    if (userIds.length === 0) return [];

    // Try to get from cache first
    const cachedUsers = await userCache.getMultiple(userIds);
    const missingIds = userIds.filter((id) => !cachedUsers.has(id));

    if (missingIds.length === 0) {
      // All found in cache
      return userIds.map((id) => cachedUsers.get(id)!);
    }

    // Fetch missing from database
    const dbUsers = await userRepository.getMultipleByIds(missingIds);

    // Cache the fetched users
    if (dbUsers.length > 0) {
      await userCache.setMultiple(dbUsers);
    }

    // Combine cached and fetched users
    const dbUsersMap = new Map(dbUsers.map((u) => [u.id, u]));

    return userIds
      .map((id) => cachedUsers.get(id) || dbUsersMap.get(id))
      .filter((u): u is PublicUserProfile => u !== undefined);
  },
};
