// Type of an Express middleware
import type { RequestHandler } from "express";
// Our own error, with a status code
import { AppError } from "@/utils/AppError";
// Checks an access token
import { verifyAccessToken } from "@/utils/tokens";

// Lets only logged-in users continue
export const requireAuth: RequestHandler = (req, res, next) => {
  // Read the token from the cookie
  const token = req.cookies?.accessToken;
  // No token means not logged in
  if (!token) {
    // Pass a 401 error to the error handler
    next(new AppError(401, "Please log in again."));
    // Stop here
    return;
  }

  try {
    // Check the token and keep the user id for the next functions
    res.locals.userId = verifyAccessToken(token).userId;
    // Continue to the route
    next();
  } catch {
    // The token is wrong or expired
    next(new AppError(401, "Please log in again."));
  }
};
