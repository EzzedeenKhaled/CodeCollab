import type { Request, Response } from "express";
import { commentSchema } from "@/schemas/comment.schema";
import { idSchema } from "@/schemas/room.schema";
import { commentService } from "@/services/comment.service";
import { notifyRoom } from "@/socket";
import { validate } from "@/utils/validate";

export const commentsController = {
  async add(req: Request, res: Response) {
    const input = validate(commentSchema, req.body);
    const { roomId, userId } = res.locals;
    const comment = await commentService.add(roomId, userId, input);
    notifyRoom(roomId, "comments:changed");
    res.status(201).json({ comment });
  },
};
