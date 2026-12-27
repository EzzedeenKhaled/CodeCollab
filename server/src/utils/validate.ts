// Zod types
import type { z } from "zod";
// Our own error, with a status code
import { AppError } from "@/utils/AppError";

// Checks data against a schema and returns the clean data
export function validate<T extends z.ZodType>(
  // The rules
  schema: T,
  // The data to check
  input: unknown,
): z.infer<T> {
  // Check without throwing
  const result = schema.safeParse(input);
  // The data breaks a rule
  if (!result.success) {
    // Send the first problem to the user as a 400 error
    throw new AppError(400, result.error.issues[0]?.message ?? "Invalid input");
  }
  // The checked data
  return result.data;
}
