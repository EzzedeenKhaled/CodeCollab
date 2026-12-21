import { Router } from "express";
import { roomsController } from "@/controllers/rooms.controller";
import { requireAuth } from "@/middleware/require-auth";
import { requireRoomMember } from "@/middleware/requireRoomMember";
import { asyncHandler } from "@/utils/asyncHandler";
import { codeRunController } from "@/controllers/code-run.controller";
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

router.post("/:roomId/run", writers, asyncHandler(codeRunController.run));

export default router;
