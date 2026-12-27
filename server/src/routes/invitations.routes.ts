// Groups routes together
import { Router } from "express";
// Functions that answer the requests
import { invitationsController } from "@/controllers/invitations.controller";
// Lets only logged-in users pass
import { requireAuth } from "@/middleware/require-auth";
// Sends async errors to the error handler
import { asyncHandler } from "@/utils/asyncHandler";

// Routes that start with /api/invitations
const router = Router();

// Every route below needs a login
router.use(requireAuth);

// List my invitations
router.get("/", asyncHandler(invitationsController.listMine));
// Accept one
router.post("/:token/accept", asyncHandler(invitationsController.accept));
// Decline one
router.post("/:token/decline", asyncHandler(invitationsController.decline));

// Used in index.ts
export default router;
