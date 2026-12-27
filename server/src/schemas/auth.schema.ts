// Zod checks that data has the right shape
import { z } from "zod";
// Reused for the password rules
import { registerSchema } from "@/schemas/register.schema";

// Rules for the login form
export const loginSchema = z.object({
  // Trim, make lowercase, then check it is an email
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email")),
  // Must not be empty
  password: z.string().min(1, "Password is required"),
});

// Rules for the "forgot password" form
export const forgotPasswordSchema = z.object({
  // Same email rule as login
  email: loginSchema.shape.email,
});

// Rules for the "choose a new password" form
export const resetPasswordSchema = z.object({
  // The code from the email link
  token: z.string().min(1, "Reset link is missing its code").max(128),
  // Same password rules as register
  password: registerSchema.shape.password,
});

// Type of the checked login data
export type LoginInput = z.infer<typeof loginSchema>;
// Type of the checked reset data
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
