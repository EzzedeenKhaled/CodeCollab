import type { Request, Response } from "express";
import { reviewSchema } from "@/schemas/review.schema";
import { reviewService } from "@/services/review.service";
import { roomService } from "@/services/room.service";
import { validate } from "@/utils/validate";

export const reviewController = {
  async create(req: Request, res: Response) {
    const input = validate(reviewSchema, req.body);
    const { roomId, userId } = res.locals;
    const room = await roomService.getRoom(roomId);
    const review = await reviewService.review(
      userId,
      input.code,
      room.mainLanguage,
    );
    res.json({ review });
  },
};
