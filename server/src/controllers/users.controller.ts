// Express types
import type { Request, Response } from "express";
// Helpers that save the tokens in cookies
import { setAccessCookie, setRefreshCookie } from "@/config/cookies";
// Rules for the profile form
import { profileSchema } from "@/schemas/profile.schema";
// Account logic
import { authService } from "@/services/auth.service";
// Checks data against a schema
import { validate } from "@/utils/validate";

// Handles the /api/users requests
export const usersController = {
  // PATCH /users/me: edits my profile
  async updateMe(req: Request, res: Response) {
    // Check the form
    const input = validate(profileSchema, req.body);
    // Save it. New tokens come back only if the password changed.
    const { user, tokens } = await authService.updateProfile(
      res.locals.userId,
      input,
    );

    // The password changed, so the old tokens stopped working
    if (tokens) {
      // Save the new refresh token
      setRefreshCookie(res, tokens.refreshToken);
      // Save the new access token
      setAccessCookie(res, tokens.accessToken);
    }

    // Send the updated user
    res.json({ message: "Profile updated", user });
  },
};
