// Express types
import type { Request, Response } from "express";
// Rules for the code to review
import { reviewSchema } from "@/schemas/review.schema";
// Asks the AI
import { reviewService } from "@/services/review.service";
// Room logic
import { roomService } from "@/services/room.service";
// Checks data against a schema
import { validate } from "@/utils/validate";

// Shown in the panel as "Reviewed by a free model."
const MODEL_NAME = "a free model";

// Handles the AI review button
export const reviewController = {
  // POST /rooms/:roomId/review
  async create(req: Request, res: Response) {
    // Check the code that was sent
    const input = validate(reviewSchema, req.body);
    // Set earlier by the middlewares
    const { roomId, userId } = res.locals;
    // Get the room, to know its language
    const room = await roomService.getRoom(roomId);
    // Ask the AI and wait for its answer
    const review = await reviewService.review(
      userId,
      input.code,
      room.mainLanguage,
    );
    // Send the review
    res.json({ review, model: MODEL_NAME });
  },
};
