// Groups routes together
import { Router } from "express";
// Functions that answer the requests
import { usersController } from "@/controllers/users.controller";
// Lets only logged-in users pass
import { requireAuth } from "@/middleware/require-auth";
// Sends async errors to the error handler
import { asyncHandler } from "@/utils/asyncHandler";

// Routes that start with /api/users
const router = Router();

// Edit my profile
router.patch("/me", requireAuth, asyncHandler(usersController.updateMe));

// Used in index.ts
export default router;
