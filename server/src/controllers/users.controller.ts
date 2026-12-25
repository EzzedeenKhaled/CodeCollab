import type { Request, Response } from "express";
import { setAccessCookie, setRefreshCookie } from "@/config/cookies";
import { profileSchema } from "@/schemas/profile.schema";
import { authService } from "@/services/auth.service";
import { validate } from "@/utils/validate";

export const usersController = {
  async updateMe(req: Request, res: Response) {
    const input = validate(profileSchema, req.body);
    const { user, tokens } = await authService.updateProfile(
      res.locals.userId,
      input,
    );

    if (tokens) {
      setRefreshCookie(res, tokens.refreshToken);
      setAccessCookie(res, tokens.accessToken);
    }

    res.json({ message: "Profile updated", user });
  },
};
