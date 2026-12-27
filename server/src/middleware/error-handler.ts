// Type of an Express error handler
import type { ErrorRequestHandler } from "express";
// Our own error, with a status code
import { AppError } from "@/utils/AppError";

// Express calls this for every error in a request
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  // An error we threw on purpose
  if (err instanceof AppError) {
    // Send its status and message
    res.status(err.status).json({ message: err.message });
    // Done with this error
    return;
  }

  // The request body was not valid JSON
  if (err instanceof SyntaxError && "body" in err) {
    // 400 = bad request
    res.status(400).json({ message: "Request body must be valid JSON." });
    // Done with this error
    return;
  }

  // PostgreSQL code for "this unique value already exists"
  if (err?.code === "23505") {
    // 409 = conflict
    res.status(409).json({ message: "Already exists" });
    // Done with this error
    return;
  }

  // An error we did not expect: log it for the developers
  console.error(err);
  // Send a general message, without internal details
  res.status(500).json({ message: "Something went wrong" });
};
