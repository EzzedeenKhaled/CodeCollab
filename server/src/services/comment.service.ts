// Queries for comments
import { commentRepository } from "@/repositories/comment.repository";
// Type of a checked comment
import type { CommentInput } from "@/schemas/comment.schema";
// The roles in a room
import { RoomRole } from "@/types/roles";
// Our own error, with a status code
import { AppError } from "@/utils/AppError";

// Comment logic
export const commentService = {
  // All comments of a room
  async list(roomId: number) {
    // Read them from the database
    return commentRepository.findForRoom(roomId);
  },

  // Adds a comment
  async add(roomId: number, userId: number, input: CommentInput) {
    // Save it and return it
    return commentRepository.create(
      roomId,
      userId,
      input.lineNumber,
      input.text,
    );
  },

  // Authors can delete their own comments. The owner can delete any.
  async remove(
    // Room the user is in
    roomId: number,
    // Comment to delete
    commentId: number,
    // Who wants to delete it
    userId: number,
    // Their role in the room
    role: RoomRole,
  ) {
    // Find the comment
    const comment = await commentRepository.findById(commentId);
    // It doesn't exist, or it is in another room
    if (!comment || comment.roomId !== roomId) {
      // 404 = not found
      throw new AppError(404, "Comment not found");
    }
    // Not the author and not the owner
    if (comment.userId !== userId && role !== RoomRole.Owner) {
      // 403 = not allowed
      throw new AppError(403, "You can only delete your own comments");
    }
    // Delete it
    await commentRepository.delete(commentId);
  },
};
