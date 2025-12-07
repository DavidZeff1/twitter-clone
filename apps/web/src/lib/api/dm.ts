import { apiClient } from "./client";
import { Conversation, Message } from "@/types/dm";

export const dmApi = {
  getConversations(cursor?: string) {
    const params = new URLSearchParams({ limit: "20" });
    if (cursor) params.set("cursor", cursor);
    return apiClient.get<{ conversations: Conversation[] }>(
      `/api/messages/conversations?${params}`
    );
  },

  getConversation(id: string) {
    return apiClient.get<{ conversation: Conversation }>(
      `/api/messages/conversations/${id}`
    );
  },

  getMessages(conversationId: string, cursor?: string) {
    const params = new URLSearchParams({ limit: "50" });
    if (cursor) params.set("cursor", cursor);
    return apiClient.get<{ messages: Message[] }>(
      `/api/messages/conversations/${conversationId}/messages?${params}`
    );
  },

  sendMessage(recipientId: string, content: string) {
    return apiClient.post<{ message: Message; conversationId: string }>(
      "/api/messages",
      {
        recipientId,
        content,
      }
    );
  },

  markAsRead(conversationId: string) {
    return apiClient.patch(
      `/api/messages/conversations/${conversationId}/read`
    );
  },

  getUnreadCount() {
    return apiClient.get<{ unreadCount: number }>("/api/messages/unread-count");
  },
};
