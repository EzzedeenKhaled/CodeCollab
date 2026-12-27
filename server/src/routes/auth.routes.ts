// Groups routes together
import { Router } from "express";
// Functions that answer the requests
import { authController } from "@/controllers/auth.controller";
// Lets only logged-in users pass
import { requireAuth } from "@/middleware/require-auth";
// Sends async errors to the error handler
import { asyncHandler } from "@/utils/asyncHandler";

// Routes that start with /api/auth
const router = Router();

// Create an account
router.post("/register", asyncHandler(authController.register));
// Log in
router.post("/login", asyncHandler(authController.login));
// Get new tokens
router.post("/refresh", asyncHandler(authController.refresh));
// Log out
router.post("/logout", asyncHandler(authController.logout));
// Ask for a reset link by email
router.post("/forgot-password", asyncHandler(authController.forgotPassword));
// Choose a new password
router.post("/reset-password", asyncHandler(authController.resetPassword));
// Get the logged-in user
router.get("/me", requireAuth, asyncHandler(authController.me));

// Used in index.ts
export default router;
