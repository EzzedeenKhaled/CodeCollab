// Node's tools for random values
import crypto from "node:crypto";
// Runs several queries as one unit
import { withTransaction, type Db } from "@/config/database";
// Settings from the .env file
import { env } from "@/config/env";
// Queries for reset links
import { passwordResetRepository } from "@/repositories/passwordReset.repository";
// Queries for refresh tokens
import { refreshTokenRepository } from "@/repositories/refreshToken.repository";
// Queries for users
import { userRepository } from "@/repositories/user.repository";
// Types of the login and reset forms
import type { LoginInput, ResetPasswordInput } from "@/schemas/auth.schema";
// Type of the profile form
import type { ProfileInput } from "@/schemas/profile.schema";
// Type of the register form
import type { RegisterInput } from "@/schemas/register.schema";
// Sends emails
import { mailService } from "@/services/mail.service";
// Our own error, with a status code
import { AppError } from "@/utils/AppError";
// Hashes tokens before they are stored
import { sha256 } from "@/utils/hash";
// Hashes and checks passwords
import { hashPassword, verifyPassword } from "@/utils/password";
// Creates and checks tokens
import {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
} from "@/utils/tokens";

// Creates both tokens for a user
async function createTokens(userId: number, db?: Db) {
  // Short token, 15 minutes
  const accessToken = generateAccessToken(userId);
  // Long token, 7 days
  const refreshToken = generateRefreshToken(userId);
  // Store the hash of the long one
  await refreshTokenRepository.create(userId, sha256(refreshToken), db);
  // Give both to the caller
  return { accessToken, refreshToken };
}

// Fails if someone else has the same email or username
async function checkNameAndEmailAreFree(
  username: string,
  email: string,
  // When editing a profile, ignore the user's own values
  userId = 0,
) {
  // Someone else has this email
  if (await userRepository.emailExists(email, userId)) {
    // 409 = conflict
    throw new AppError(409, "Email already in use");
  }
  // Someone else has this username
  if (await userRepository.usernameExists(username, userId)) {
    // 409 = conflict
    throw new AppError(409, "Username already taken");
  }
}

// Logic for accounts and logins
export const authService = {
  // Creates an account and logs the user in
  async register(input: RegisterInput) {
    // Stop if the name or email is taken
    await checkNameAndEmailAreFree(input.username, input.email);

    // Never store the real password
    const passwordHash = await hashPassword(input.password);
    // Save the user
    const user = await userRepository.create(
      input.username,
      input.email,
      passwordHash,
    );

    // The user and their tokens
    return { user, ...(await createTokens(user.id)) };
  },

  // Returns null for a wrong email or password, so both look the same.
  async login(input: LoginInput) {
    // Get the stored hash for this email
    const found = await userRepository.findPasswordHash({ email: input.email });
    // No such account, or the wrong password
    if (!found || !(await verifyPassword(input.password, found.hash))) {
      // The controller sends the same message for both
      return null;
    }

    // Get the user without the hash
    const user = await userRepository.findById(found.id);
    // The account was deleted in the meantime
    if (!user) return null;

    // The user and their tokens
    return { user, ...(await createTokens(user.id)) };
  },

  // Swaps a valid refresh token for a new pair. Each token works only once.
  async refresh(refreshToken: string | undefined) {
    // No cookie was sent
    if (!refreshToken) return null;

    // Filled in by the check below
    let userId: number;
    try {
      // Check the token and read the user id
      userId = verifyRefreshToken(refreshToken).userId;
    } catch {
      // The token is wrong or expired
      return null;
    }

    // Delete it, so it can't be used again
    const deleted = await refreshTokenRepository.deleteByTokenHash(
      // The database stores the hash, so search by the hash
      sha256(refreshToken),
    );
    // It was already used, or the user logged out
    if (deleted === 0) return null;

    // Give a new pair
    return createTokens(userId);
  },

  // Finds a user by id
  async getUser(userId: number) {
    // The user, or null
    return userRepository.findById(userId);
  },

  // A new password logs out every device, then gives this one new tokens.
  async updateProfile(userId: number, input: ProfileInput) {
    // Get the stored password hash
    const found = await userRepository.findPasswordHash({ id: userId });
    // The current password must be right
    if (!found || !(await verifyPassword(input.currentPassword, found.hash))) {
      // 400 = bad request
      throw new AppError(400, "Current password is wrong.");
    }

    // Stop if someone else has the new name or email
    await checkNameAndEmailAreFree(input.username, input.email, userId);

    // Take the fields out of the form
    const { username, email, newPassword } = input;
    // The password stays the same
    if (!newPassword) {
      // Save only the name and email
      const user = await userRepository.update(userId, { username, email });
      // No new tokens are needed
      return { user, tokens: null };
    }

    // Hash the new password
    const passwordHash = await hashPassword(newPassword);
    // Do the next steps together, or not at all
    return withTransaction(async (client) => {
      // Save the profile with the new password
      const user = await userRepository.update(
        userId,
        // The new values
        { username, email, passwordHash },
        client,
      );
      // Log out every device
      await refreshTokenRepository.deleteAllForUser(userId, client);
      // New tokens keep this device logged in
      return { user, tokens: await createTokens(userId, client) };
    });
  },

  // Emails a link to choose a new password. It never tells the caller
  // whether the email has an account, so nobody can use it to find accounts.
  async requestPasswordReset(email: string): Promise<void> {
    // The email settings are missing
    if (!mailService.isSetUp) {
      // 503 = service not available
      throw new AppError(503, "Email is not set up on the server yet.");
    }

    // Look for the account
    const user = await userRepository.findByEmail(email);
    // No account: stop quietly
    if (!user) return;
    // At most one email a minute per account.
    if (await passwordResetRepository.wasRequestedRecently(user.id)) return;

    // Random secret for the link
    const token = crypto.randomBytes(32).toString("hex");
    // Store its hash and cancel older links
    await passwordResetRepository.replaceForUser(user.id, sha256(token));

    // Not awaited: the reply takes the same time with or without an account.
    // The page where the user chooses a new password
    const link = `${env.clientUrl}/reset-password?token=${token}`;
    // Send the email in the background
    mailService
      // To the user's own address
      .sendPasswordReset(user.email, user.username, link)
      // If it fails, only log it
      .catch((error) =>
        console.error("Sending password reset email failed:", error),
      );
  },

  // The link works once. Changing the password logs out every device.
  async resetPassword(input: ResetPasswordInput): Promise<void> {
    // Do all the steps together, or not at all
    await withTransaction(async (client) => {
      // Use the token up and find its user
      const userId = await passwordResetRepository.consume(
        // The database stores the hash, so search by the hash
        sha256(input.token),
        client,
      );
      // Unknown, used or expired
      if (!userId) {
        // 400 = bad request
        throw new AppError(
          400,
          "This reset link is invalid or has expired. Ask for a new one.",
        );
      }
      // Save the hash of the new password
      await userRepository.setPasswordHash(
        userId,
        // Hash the new password
        await hashPassword(input.password),
        client,
      );
      // Log out every device
      await refreshTokenRepository.deleteAllForUser(userId, client);
    });
  },

  // Ends the current session
  async logout(refreshToken: string | undefined): Promise<void> {
    // Nothing to delete
    if (!refreshToken) return;
    // Delete the token, so it stops working
    await refreshTokenRepository.deleteByTokenHash(sha256(refreshToken));
  },
};
