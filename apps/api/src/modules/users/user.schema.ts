import { z } from "zod";

export const updateProfileSchema = z.object({
  displayName: z
    .string()
    .min(1, "Display name cannot be empty")
    .max(50, "Display name must be at most 50 characters")
    .trim()
    .optional(),
  bio: z
    .string()
    .max(160, "Bio must be at most 160 characters")
    .trim()
    .nullable()
    .optional(),
  location: z
    .string()
    .max(100, "Location must be at most 100 characters")
    .trim()
    .nullable()
    .optional(),
  website: z
    .string()
    .max(100, "Website must be at most 100 characters")
    .url("Invalid website URL")
    .nullable()
    .optional()
    .or(z.literal("")),
  avatarUrl: z.string().url("Invalid avatar URL").nullable().optional(),
  bannerUrl: z.string().url("Invalid banner URL").nullable().optional(),
});

export const getUserByUsernameSchema = z.object({
  username: z.string().min(1).max(30),
});

export const getUserByIdSchema = z.object({
  id: z.string().uuid("Invalid user ID"),
});

export const searchUsersSchema = z.object({
  q: z.string().min(1, "Search query is required").max(100),
  limit: z.coerce.number().min(1).max(50).default(20),
  cursor: z.string().optional(),
});

export type UpdateProfileSchema = z.infer<typeof updateProfileSchema>;
export type GetUserByUsernameSchema = z.infer<typeof getUserByUsernameSchema>;
export type GetUserByIdSchema = z.infer<typeof getUserByIdSchema>;
export type SearchUsersSchema = z.infer<typeof searchUsersSchema>;
