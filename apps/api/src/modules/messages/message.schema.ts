import { z } from "zod";

export const sendMessageSchema = z.object({
  recipientId: z.string().uuid("Invalid recipient ID"),
  content: z
    .string()
    .min(1, "Message cannot be empty")
    .max(10000, "Message too long"),
});

export const conversationIdSchema = z.object({
  conversationId: z.string().uuid("Invalid conversation ID"),
});

export const paginationSchema = z.object({
  limit: z.coerce.number().min(1).max(50).default(20),
  cursor: z.string().optional(),
});

export type SendMessageSchema = z.infer<typeof sendMessageSchema>;
