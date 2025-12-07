import { apiClient } from "./client";
import { Tweet } from "@/types/tweet";

export const timelineApi = {
  getHome(cursor?: string) {
    const params = new URLSearchParams({ limit: "20" });
    if (cursor) params.set("cursor", cursor);
    return apiClient.get<{ tweets: Tweet[] }>(`/api/timeline/home?${params}`);
  },

  getForYou(cursor?: string) {
    const params = new URLSearchParams({ limit: "20" });
    if (cursor) params.set("cursor", cursor);
    return apiClient.get<{ tweets: Tweet[] }>(`/api/timeline/for-you?${params}`);
  },
};
