// Zod checks that data has the right shape
import { z } from "zod";
// The roles in a room
import { RoomRole } from "@/types/roles";

// Biggest number a PostgreSQL INTEGER can hold
const MAX_INT = 2_147_483_647;

// Languages a room can use
export const LANGUAGES = ["javascript", "python"] as const;

// An id: a positive whole number. Text from the URL becomes a number.
export const idSchema = z.coerce.number().int().positive().max(MAX_INT);
// Rules for a room id
export const roomIdSchema = idSchema;
// Rules for a user id
export const userIdSchema = idSchema;

// Rules for creating or editing a room
export const roomFormSchema = z.object({
  // Room name
  name: z
    // Must be text
    .string()
    // Remove spaces at both ends
    .trim()
    // At least 3 characters
    .min(3, "Room name must be at least 3 characters long")
    // At most 100 characters
    .max(100, "Room name must be 100 characters or less"),
  // Optional description, empty by default
  description: z.string().trim().max(1000).default(""),
  // Must be one of LANGUAGES
  mainLanguage: z.enum(LANGUAGES, "Pick a supported language"),
  // Public or private, private by default
  visibility: z.enum(["public", "private"]).default("private"),
});

// Rules for the filters of the public rooms page
export const publicRoomsQuerySchema = z.object({
  // Text to search for, optional
  search: z.string().trim().max(100).optional(),
  // Show only this language, optional
  language: z.enum(LANGUAGES).optional(),
  // Page number, starting at 1
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});

// Rules for inviting someone
export const inviteSchema = z.object({
  // Trim, make lowercase, then check it is an email
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email")),
  // Nobody can be invited as owner
  role: z.enum([RoomRole.Editor, RoomRole.Guest], "Pick Editor or Guest"),
});

// Rules for changing a member's role
export const memberRoleSchema = z.object({
  // Nobody can be made owner
  role: z.enum([RoomRole.Editor, RoomRole.Guest], "Pick Editor or Guest"),
});

// Rules for the code of an invitation
export const invitationTokenSchema = z
  // Must be text
  .string()
  // Remove spaces at both ends
  .trim()
  // Can't be empty
  .min(1, "Invitation code is required")
  // Same length as the database column
  .max(64);

// Type of the checked room form
export type RoomFormInput = z.infer<typeof roomFormSchema>;
// Type of the checked filters
export type PublicRoomsQuery = z.infer<typeof publicRoomsQuerySchema>;
// Type of the checked invitation
export type InviteInput = z.infer<typeof inviteSchema>;
