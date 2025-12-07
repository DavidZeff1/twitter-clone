import { apiClient } from "./client";
import { Tweet } from "@/types/tweet";

export const tweetsApi = {
  create(content: string, replyToId?: string) {
    return apiClient.post<{ tweet: Tweet }>("/api/tweets", { content, replyToId });
  },

  get(id: string) {
    return apiClient.get<{ tweet: Tweet }>(`/api/tweets/${id}`);
  },

  delete(id: string) {
    return apiClient.delete(`/api/tweets/${id}`);
  },

  like(id: string) {
    return apiClient.post<{ isLiked: boolean; likeCount: number }>(`/api/tweets/${id}/like`);
  },

  unlike(id: string) {
    return apiClient.delete<{ isLiked: boolean; likeCount: number }>(`/api/tweets/${id}/like`);
  },

  retweet(id: string) {
    return apiClient.post<{ isRetweeted: boolean; retweetCount: number }>(`/api/tweets/${id}/retweet`);
  },

  unretweet(id: string) {
    return apiClient.delete<{ isRetweeted: boolean; retweetCount: number }>(`/api/tweets/${id}/retweet`);
  },
};
