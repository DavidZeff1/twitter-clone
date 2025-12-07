import { apiClient } from "./client";
import { Tweet } from "@/types/tweet";
import { User } from "@/types/user";

export const searchApi = {
  tweets(query: string, cursor?: string) {
    const params = new URLSearchParams({ q: query, limit: "20" });
    if (cursor) params.set("cursor", cursor);
    return apiClient.get<{ tweets: Tweet[] }>(`/api/search/tweets?${params}`);
  },

  users(query: string, limit = 20) {
    const params = new URLSearchParams({ q: query, limit: String(limit) });
    return apiClient.get<{ users: User[] }>(`/api/search/users?${params}`);
  },

  all(query: string) {
    const params = new URLSearchParams({ q: query, limit: "10" });
    return apiClient.get<{ tweets: Tweet[]; users: User[] }>(
      `/api/search/all?${params}`
    );
  },

  hashtag(tag: string, cursor?: string) {
    const params = new URLSearchParams({ limit: "20" });
    if (cursor) params.set("cursor", cursor);
    return apiClient.get<{ tweets: Tweet[] }>(
      `/api/search/hashtag/${encodeURIComponent(tag)}?${params}`
    );
  },

  trending(limit = 10) {
    return apiClient.get<{ hashtags: { tag: string; count: number }[] }>(
      `/api/search/trending?limit=${limit}`
    );
  },
};
