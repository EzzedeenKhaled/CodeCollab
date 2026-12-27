// Zod checks that data has the right shape
import { z } from "zod";

// Rules for an AI review request
export const reviewSchema = z.object({
  // The code to review
  code: z
    // Must be text
    .string("Code is required")
    // Must have something other than spaces
    .regex(/\S/, "Code is required")
    // Can't be too long for the AI
    .max(20_000, "Code must be 20,000 characters or less"),
});
