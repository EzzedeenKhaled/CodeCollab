// Express types
import type { Request, Response } from "express";
// Cookie names and helpers
import {
  REFRESH_COOKIE_NAME,
  CookieOptions,
  ACCESS_COOKIE_NAME,
  setAccessCookie,
  setRefreshCookie,
} from "@/config/cookies";
// Rules for the login and password forms
import {
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
} from "@/schemas/auth.schema";
// Account logic
import { authService } from "@/services/auth.service";
// Our own error, with a status code
import { AppError } from "@/utils/AppError";
// Checks data against a schema
import { validate } from "@/utils/validate";
// Checks the register form
import { validateRegister } from "@/validators/auth.validator";

// Handles the /api/auth requests
export const authController = {
  // POST /register: creates an account
  async register(req: Request, res: Response): Promise<void> {
    // Check the form
    const input = validateRegister(req.body);
    // Create the user and the tokens
    const result = await authService.register(input);

    // Save the refresh token in a cookie
    setRefreshCookie(res, result.refreshToken);
    // Save the access token in a cookie
    setAccessCookie(res, result.accessToken);

    // 201 = created
    res.status(201).json({
      // Message for the website
      message: "Account created.",
      // The new user
      user: result.user,
    });
  },

  // POST /login: logs a user in
  async login(req: Request, res: Response): Promise<void> {
    // Check the form without throwing
    const validation = loginSchema.safeParse(req.body);

    // The form is not valid
    if (!validation.success) {
      // 400 = bad request
      throw new AppError(400, "Invalid email or password format.");
    }

    // Check the email and password
    const result = await authService.login(validation.data);
    // They don't match an account
    if (!result) {
      // 401 = not logged in
      throw new AppError(401, "Invalid email or password.");
    }

    // Save the refresh token in a cookie
    setRefreshCookie(res, result.refreshToken);
    // Save the access token in a cookie
    setAccessCookie(res, result.accessToken);

    // 200 = OK
    res.status(200).json({
      // Message for the website
      message: "Login successful",
      // The user who logged in
      user: result.user,
    });
  },

  // POST /refresh: gives new tokens when the access token has expired
  async refresh(req: Request, res: Response): Promise<void> {
    // Swap the old refresh token for new tokens
    const result = await authService.refresh(
      // The refresh token from the cookie
      req.cookies?.[REFRESH_COOKIE_NAME],
    );

    // The refresh token is missing, used or expired
    if (!result) {
      // Delete the useless cookie
      res.clearCookie(REFRESH_COOKIE_NAME, CookieOptions);
      // The user has to log in again
      throw new AppError(401, "Please log in again.");
    }

    // Save the new refresh token
    setRefreshCookie(res, result.refreshToken);
    // Save the new access token
    setAccessCookie(res, result.accessToken);

    // Tell the website it worked
    res.status(200).json({ message: "Token refreshed" });
  },

  // GET /me: returns the logged-in user
  async me(_req: Request, res: Response): Promise<void> {
    // Find the user by the id from the token
    const user = await authService.getUser(res.locals.userId);

    // The account no longer exists
    if (!user) {
      // 404 = not found
      throw new AppError(404, "User not found.");
    }

    // Send the user
    res.status(200).json({ user });
  },

  // POST /forgot-password: emails a reset link
  async forgotPassword(req: Request, res: Response): Promise<void> {
    // Check the form and take the email
    const { email } = validate(forgotPasswordSchema, req.body);
    // Send the link if the account exists
    await authService.requestPasswordReset(email);

    // Same answer whether or not the email has an account.
    res.status(200).json({
      // Message for the website
      message: "If that email has an account, we sent it a reset link.",
    });
  },

  // POST /reset-password: saves the new password
  async resetPassword(req: Request, res: Response): Promise<void> {
    // Check the form
    const input = validate(resetPasswordSchema, req.body);
    // Check the link and change the password
    await authService.resetPassword(input);

    // Delete the refresh cookie
    res.clearCookie(REFRESH_COOKIE_NAME, CookieOptions);
    // Delete the access cookie
    res.clearCookie(ACCESS_COOKIE_NAME, CookieOptions);
    // Tell the user it worked
    res.status(200).json({ message: "Password changed. You can log in now." });
  },

  // POST /logout: logs the user out
  async logout(req: Request, res: Response): Promise<void> {
    // Read the refresh token from the cookie
    const refreshToken = req.cookies?.[REFRESH_COOKIE_NAME];

    // Delete it from the database
    await authService.logout(refreshToken);

    // Delete the refresh cookie
    res.clearCookie(REFRESH_COOKIE_NAME, CookieOptions);
    // Delete the access cookie
    res.clearCookie(ACCESS_COOKIE_NAME, CookieOptions);

    // Tell the website it worked
    res.status(200).json({
      // Message for the website
      message: "Logout successful",
    });
  },
};
