// Node's hashing function
import { createHash } from "node:crypto";

// Turns text into a fixed code that can't be turned back
export const sha256 = (value: string) =>
  // Hash the value with SHA-256 and return it as hex text
  createHash("sha256").update(value).digest("hex");
