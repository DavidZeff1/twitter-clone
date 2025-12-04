import { z } from "zod";

export const createTweetSchema = z.object({
  content: z
    .string()
    .min(1, "Tweet cannot be empty")
    .max(280, "Tweet must be at most 280 characters")
    .trim(),
  replyToId: z.string().uuid("Invalid tweet ID").optional(),
  quoteTweetId: z.string().uuid("Invalid tweet ID").optional(),
  mediaIds: z
    .array(z.string().uuid("Invalid media ID"))
    .max(4, "Maximum 4 media items allowed")
    .optional(),
});

export const getTweetByIdSchema = z.object({
  id: z.string().uuid("Invalid tweet ID"),
});

export const getTweetRepliesSchema = z.object({
  id: z.string().uuid("Invalid tweet ID"),
});

export const getUserTweetsSchema = z.object({
  userId: z.string().uuid("Invalid user ID"),
});

export const tweetPaginationSchema = z.object({
  limit: z.coerce.number().min(1).max(50).default(20),
  cursor: z.string().optional(),
});

export type CreateTweetSchema = z.infer<typeof createTweetSchema>;
export type GetTweetByIdSchema = z.infer<typeof getTweetByIdSchema>;
export type TweetPaginationSchema = z.infer<typeof tweetPaginationSchema>;
