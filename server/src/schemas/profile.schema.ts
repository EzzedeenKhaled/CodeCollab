// Zod checks that data has the right shape
import { z } from "zod";
// Reused for the same rules as register
import { registerSchema } from "@/schemas/register.schema";

// Every change needs the current password. A new password is optional.
export const profileSchema = z.object({
  // Same rules as register
  username: registerSchema.shape.username,
  // Same rules as register
  email: registerSchema.shape.email,
  // Must be filled in
  currentPassword: z.string().min(1, "Current password is required."),
  // Same rules as register, but may be left out
  newPassword: registerSchema.shape.password.optional(),
});

// Type of the checked profile data
export type ProfileInput = z.infer<typeof profileSchema>;
