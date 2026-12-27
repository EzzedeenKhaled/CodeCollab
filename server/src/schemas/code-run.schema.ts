// Zod checks that data has the right shape
import { z } from "zod";

// Rules for running code
export const codeRunSchema = z.object({
  // The code, up to 200,000 characters
  code: z.string().max(200_000),
});
