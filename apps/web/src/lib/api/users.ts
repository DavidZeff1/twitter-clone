import { apiClient } from "./client";
import { User } from "@/types/user";
import { Tweet } from "@/types/tweet";

export const usersApi = {
  get(id: string) {
    return apiClient.get<{ user: User }>(`/api/users/${id}`);
  },

  getByUsername(username: string) {
    return apiClient.get<{ user: User }>(`/api/users/by-username/${username}`);
  },

  updateProfile(data: {
    displayName?: string;
    bio?: string;
    location?: string;
    website?: string;
  }) {
    return apiClient.patch<{ user: User }>("/api/users/me", data);
  },

  getTweets(userId: string, cursor?: string, includeReplies = false) {
    const params = new URLSearchParams({ limit: "20" });
    if (cursor) params.set("cursor", cursor);
    if (includeReplies) params.set("includeReplies", "true");
    return apiClient.get<{ tweets: Tweet[] }>(
      `/api/users/${userId}/tweets?${params}`
    );
  },

  getLikes(userId: string, cursor?: string) {
    const params = new URLSearchParams({ limit: "20" });
    if (cursor) params.set("cursor", cursor);
    return apiClient.get<{ tweets: Tweet[] }>(
      `/api/users/${userId}/likes?${params}`
    );
  },

  follow(userId: string) {
    return apiClient.post<{ success: boolean; followerCount: number }>(
      `/api/users/${userId}/follow`
    );
  },

  unfollow(userId: string) {
    return apiClient.delete<{ success: boolean; followerCount: number }>(
      `/api/users/${userId}/follow`
    );
  },

  getFollowers(userId: string, cursor?: string) {
    const params = new URLSearchParams({ limit: "20" });
    if (cursor) params.set("cursor", cursor);
    return apiClient.get<{ users: User[] }>(
      `/api/users/${userId}/followers?${params}`
    );
  },

  getFollowing(userId: string, cursor?: string) {
    const params = new URLSearchParams({ limit: "20" });
    if (cursor) params.set("cursor", cursor);
    return apiClient.get<{ users: User[] }>(
      `/api/users/${userId}/following?${params}`
    );
  },

  getStats(userId: string) {
    return apiClient.get<{ followerCount: number; followingCount: number }>(
      `/api/users/${userId}/stats`
    );
  },
};
