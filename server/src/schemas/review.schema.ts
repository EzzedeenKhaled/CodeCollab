import { z } from "zod";

export const reviewSchema = z.object({
  code: z
    .string("Code is required")
    .regex(/\S/, "Code is required")
    .max(20_000, "Code must be 20,000 characters or less"),
});
