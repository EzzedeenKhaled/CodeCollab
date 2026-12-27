// Library that creates and checks JWT tokens
import jwt, { JwtPayload } from "jsonwebtoken";
// Node's tools for random values
import crypto from "node:crypto";
// Holds the secret keys
import { env } from "@/config/env";

// The data stored inside a token
export class TokenPayload {
  // Only the user id
  constructor(public userId: number) {}
}

// Creates the short token sent with every request
export function generateAccessToken(userId: number): string {
  // Sign it with the access secret, valid for 15 minutes
  return jwt.sign({ userId }, env.jwtAccessSecret, { expiresIn: "15m" });
}

// Creates the long token used to get new access tokens
export function generateRefreshToken(userId: number): string {
  // A random id keeps two tokens made in the same second different.
  // Sign it with the refresh secret
  return jwt.sign({ userId }, env.jwtRefreshSecret, {
    // Valid for 7 days
    expiresIn: "7d",
    // The random id
    jwtid: crypto.randomUUID(),
  });
}

// Checks an access token and returns its data
export function verifyAccessToken(token: string): TokenPayload {
  // Fails if the token was changed or has expired
  const decoded = jwt.verify(token, env.jwtAccessSecret);

  // The data inside must have a numeric user id
  if (typeof decoded === "string" || typeof decoded.userId !== "number") {
    // Refuse any other content
    throw new Error("Invalid access token payload");
  }

  // Return the user id
  return new TokenPayload(decoded.userId);
}

// Same check for a refresh token
export function verifyRefreshToken(token: string): TokenPayload {
  // Fails if the token was changed or has expired
  const decoded = jwt.verify(token, env.jwtRefreshSecret);

  // The data inside must have a numeric user id
  if (typeof decoded === "string" || typeof decoded.userId !== "number") {
    // Refuse any other content
    throw new Error("Invalid refresh token payload");
  }

  // Return the user id
  return new TokenPayload(decoded.userId);
}
