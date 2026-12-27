// Express types
import { type Request, type Response, type NextFunction } from "express";

// Wraps an async controller so its errors are not lost
export const asyncHandler =
  // Takes the controller and returns a safe version of it
  (fn: Function) => async (req: Request, res: Response, next: NextFunction) => {
    try {
      // Run the controller
      await fn(req, res, next);
    } catch (err) {
      // Send any error to the error handler
      next(err);
    }
  };
