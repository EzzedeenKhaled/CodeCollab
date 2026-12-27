// Type of the Express response
import type { Response } from "express";
// Settings read from the .env file
import { env } from "@/config/env";

// Name of the cookie that holds the refresh token
export const REFRESH_COOKIE_NAME = "refreshToken";
// Name of the cookie that holds the access token
export const ACCESS_COOKIE_NAME = "accessToken";

// Options shared by both cookies
export const CookieOptions = {
  // JavaScript in the browser can't read the cookie
  httpOnly: true,
  // Other sites can't send the cookie with their requests, except normal links
  sameSite: "lax",
  // In production, send the cookie only over HTTPS
  secure: env.isProduction,
} as const;

// 7 days in milliseconds (life of the refresh cookie)
const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000;
// 15 minutes in milliseconds (life of the access cookie)
const FIFTEEN_MINUTES = 15 * 60 * 1000;

// Saves the refresh token in a cookie
export function setRefreshCookie(res: Response, refreshToken: string) {
  // Add the cookie to the response
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    // Use the shared options
    ...CookieOptions,
    // The browser deletes it after 7 days
    maxAge: SEVEN_DAYS,
  });
}

// Saves the access token in a cookie
export function setAccessCookie(res: Response, accessToken: string) {
  // Add the cookie to the response
  res.cookie(ACCESS_COOKIE_NAME, accessToken, {
    // Use the shared options
    ...CookieOptions,
    // The browser deletes it after 15 minutes
    maxAge: FIFTEEN_MINUTES,
  });
}
