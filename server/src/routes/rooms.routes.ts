import { Router } from "express";
import { roomsController } from "@/controllers/rooms.controller";
import { requireAuth } from "@/middleware/require-auth";
import { requireRoomMember } from "@/middleware/requireRoomMember";
import { asyncHandler } from "@/utils/asyncHandler";
import { commentsController } from "@/controllers/comments.controller";
import { WRITER_ROLES } from "@/types/roles";
const router = Router();

router.use(requireAuth);
const writers = requireRoomMember(...WRITER_ROLES);

router.get("/", asyncHandler(roomsController.list));
router.get("/stats", asyncHandler(roomsController.stats));
router.get(
  "/:roomId",
  requireRoomMember(),
  asyncHandler(roomsController.getOne),
);

router.post("/:roomId/comments", writers, asyncHandler(commentsController.add));

export default router;
