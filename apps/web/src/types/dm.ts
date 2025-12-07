import { PublicUser } from "./user";

export interface Conversation {
  id: string;
  participant: PublicUser & { isVerified: boolean };
  lastMessage: {
    id: string;
    content: string;
    senderId: string;
    createdAt: string;
  } | null;
  unreadCount: number;
  createdAt: string;
}

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  isRead: boolean;
  createdAt: string;
  sender: PublicUser;
}
