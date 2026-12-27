// Groups routes together
import { Router } from "express";
// Answers comment requests
import { commentsController } from "@/controllers/comments.controller";
// Answers run requests
import { codeRunController } from "@/controllers/code-run.controller";
// Answers member requests
import { membersController } from "@/controllers/members.controller";
// Answers chat history requests
import { messagesController } from "@/controllers/messages.controller";
// Answers AI review requests
import { reviewController } from "@/controllers/review.controller";
// Answers room requests
import { roomsController } from "@/controllers/rooms.controller";
// Lets only logged-in users pass
import { requireAuth } from "@/middleware/require-auth";
// Lets only room members pass
import { requireRoomMember } from "@/middleware/requireRoomMember";
// The roles in a room
import { RoomRole, WRITER_ROLES } from "@/types/roles";
// Sends async errors to the error handler
import { asyncHandler } from "@/utils/asyncHandler";

// Routes that start with /api/rooms
const router = Router();
// Any member of the room may pass
const anyMember = requireRoomMember();
// Only the owner may pass
const ownerOnly = requireRoomMember(RoomRole.Owner);
// Only the owner and editors may pass
const writers = requireRoomMember(...WRITER_ROLES);

// Every route below needs a login
router.use(requireAuth);

// List my rooms
router.get("/", asyncHandler(roomsController.list));
// Create a room
router.post("/", asyncHandler(roomsController.create));
// Numbers for the dashboard
router.get("/stats", asyncHandler(roomsController.stats));
// List the public rooms
router.get("/public", asyncHandler(roomsController.listPublic));

// Open one room
router.get("/:roomId", anyMember, asyncHandler(roomsController.getOne));
// Running code is for people who can edit it, not for guests.
router.post("/:roomId/run", writers, asyncHandler(codeRunController.run));
// Ask the AI for a review
router.post("/:roomId/review", writers, asyncHandler(reviewController.create));
// Edit the room
router.put("/:roomId", ownerOnly, asyncHandler(roomsController.update));
// Delete the room
router.delete("/:roomId", ownerOnly, asyncHandler(roomsController.remove));
// Join a public room
router.post("/:roomId/join", asyncHandler(roomsController.joinPublic));

// Invite someone by email
router.post(
  // Address of the request
  "/:roomId/invitations",
  // Only the owner may do this
  ownerOnly,
  // Function that answers it
  asyncHandler(membersController.invite),
);
// Change a member's role
router.patch(
  // Address of the request
  "/:roomId/members/:userId",
  // Only the owner may do this
  ownerOnly,
  // Function that answers it
  asyncHandler(membersController.changeRole),
);
// Remove a member
router.delete(
  // Address of the request
  "/:roomId/members/:userId",
  // Only the owner may do this
  ownerOnly,
  // Function that answers it
  asyncHandler(membersController.remove),
);

// Leave the room
router.post("/:roomId/leave", anyMember, membersController.leave);

// Get the latest chat messages
router.get(
  // Address of the request
  "/:roomId/messages",
  // Any member may do this
  anyMember,
  // Function that answers it
  asyncHandler(messagesController.list),
);

// Get the comments
router.get(
  // Address of the request
  "/:roomId/comments",
  // Any member may do this
  anyMember,
  // Function that answers it
  asyncHandler(commentsController.list),
);
// Add a comment
router.post("/:roomId/comments", writers, asyncHandler(commentsController.add));
// Delete a comment
router.delete(
  // Address of the request
  "/:roomId/comments/:commentId",
  // Only the owner and editors may do this
  writers,
  // Function that answers it
  asyncHandler(commentsController.remove),
);

// Used in index.ts
export default router;
