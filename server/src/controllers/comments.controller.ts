// Express types
import type { Request, Response } from "express";
// Rules for a comment
import { commentSchema } from "@/schemas/comment.schema";
// Rules for an id
import { idSchema } from "@/schemas/room.schema";
// Comment logic
import { commentService } from "@/services/comment.service";
// Sends a live event to a room
import { notifyRoom } from "@/socket";
// Checks data against a schema
import { validate } from "@/utils/validate";

// Handles the comments of a room
export const commentsController = {
  // GET /comments: all comments of the room
  async list(_req: Request, res: Response) {
    // Read them from the database
    const comments = await commentService.list(res.locals.roomId);
    // Send them
    res.json({ comments });
  },

  // POST /comments: adds a comment
  async add(req: Request, res: Response) {
    // Check the comment
    const input = validate(commentSchema, req.body);
    // Set earlier by the middlewares
    const { roomId, userId } = res.locals;
    // Save it
    const comment = await commentService.add(roomId, userId, input);
    // Tell everyone in the room to reload the comments
    notifyRoom(roomId, "comments:changed");
    // 201 = created
    res.status(201).json({ comment });
  },

  // DELETE /comments/:commentId: deletes a comment
  async remove(req: Request, res: Response) {
    // Check the id from the URL
    const commentId = validate(idSchema, req.params.commentId);
    // Set earlier by the middlewares
    const { roomId, userId, role } = res.locals;
    // Delete it if this user is allowed to
    await commentService.remove(roomId, commentId, userId, role);
    // Tell everyone in the room to reload the comments
    notifyRoom(roomId, "comments:changed");
    // Tell the website it worked
    res.json({ message: "Comment deleted" });
  },
};
