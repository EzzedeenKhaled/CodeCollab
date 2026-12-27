// Zod checks that data has the right shape
import { z } from "zod";

// Error messages shown to the user
const MESSAGES = {
  // Username is empty
  usernameRequired: "Username is required.",
  // Username is too short or too long
  usernameLength: "Username must be between 3 and 50 characters.",
  // Username has characters that are not allowed
  usernameCharacters:
    // Text of that message
    "Username can only contain letters, numbers, underscores and hyphens.",
  // Email is empty
  emailRequired: "Email is required.",
  // Email is not a real address
  emailInvalid: "Enter a valid email address.",
  // Password is empty
  passwordRequired: "Password is required.",
  // Password is too short or too long
  passwordLength: "Password must be between 8 and 128 characters.",
  // Password is too simple
  passwordStrength: "Password must contain at least one letter and one number.",
};

// Rules for the register form
export const registerSchema = z.object({
  // Rules for the username
  username: z
    // Must be text
    .string({ error: MESSAGES.usernameRequired })
    // Remove spaces at both ends
    .trim()
    // Can't be empty
    .min(1, MESSAGES.usernameRequired)
    // At least 3 characters
    .min(3, MESSAGES.usernameLength)
    // At most 50 characters
    .max(50, MESSAGES.usernameLength)
    // Only letters, numbers, _ and -
    .regex(/^[a-zA-Z0-9_-]+$/, MESSAGES.usernameCharacters),

  // Rules for the email
  email: z
    // Must be text
    .string({ error: MESSAGES.emailRequired })
    // Remove spaces at both ends
    .trim()
    // Always stored in lowercase
    .toLowerCase()
    // Can't be empty
    .min(1, MESSAGES.emailRequired)
    // Must fit in the database column
    .max(255, MESSAGES.emailInvalid)
    // Must look like an email
    .pipe(z.email(MESSAGES.emailInvalid)),

  // Rules for the password
  password: z
    // Must be text
    .string({ error: MESSAGES.passwordRequired })
    // Can't be empty
    .min(1, MESSAGES.passwordRequired)
    // At least 8 characters
    .min(8, MESSAGES.passwordLength)
    // At most 128 characters
    .max(128, MESSAGES.passwordLength)
    // At least one letter
    .regex(/[a-zA-Z]/, MESSAGES.passwordStrength)
    // At least one number
    .regex(/[0-9]/, MESSAGES.passwordStrength),
});

// Type of the checked register data
export type RegisterInput = z.infer<typeof registerSchema>;
