// Zod checks that data has the right shape
import { z } from "zod";

// Rules for a new comment
export const commentSchema = z.object({
  // The line of code it is about. Text like "5" becomes 5.
  lineNumber: z.coerce
    // Must be a number
    .number()
    // Without decimals
    .int()
    // Lines start at 1
    .min(1, "Line number must be 1 or more")
    // Highest line allowed
    .max(100_000),
  // What the comment says
  text: z
    // Must be text
    .string()
    // Remove spaces at both ends
    .trim()
    // Can't be empty
    .min(1, "Comment can't be empty")
    // Can't be too long
    .max(2000, "Comment must be 2000 characters or less"),
});

// Type of the checked comment
export type CommentInput = z.infer<typeof commentSchema>;
