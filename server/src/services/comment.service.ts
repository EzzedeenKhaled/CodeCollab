import { commentRepository } from "@/repositories/comment.repository";
import type { CommentInput } from "@/schemas/comment.schema";
import { RoomRole } from "@/types/roles";
import { AppError } from "@/utils/AppError";

export const commentService = {
  async add(roomId: number, userId: number, input: CommentInput) {
    return commentRepository.create(
      roomId,
      userId,
      input.lineNumber,
      input.text,
    );
  },
};
