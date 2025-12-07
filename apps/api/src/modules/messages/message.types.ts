export interface Conversation {
  id: string;
  participant1Id: string;
  participant2Id: string;
  lastMessageId: string | null;
  lastMessageAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ConversationWithParticipant extends Conversation {
  participant: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
    isVerified: boolean;
  };
  lastMessage: {
    id: string;
    content: string;
    senderId: string;
    createdAt: Date;
  } | null;
  unreadCount: number;
}

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  isRead: boolean;
  createdAt: Date;
}

export interface MessageWithSender extends Message {
  sender: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
  };
}

export interface SendMessageInput {
  recipientId: string;
  content: string;
}

export interface ConversationParticipants {
  participant1Id: string;
  participant2Id: string;
}
