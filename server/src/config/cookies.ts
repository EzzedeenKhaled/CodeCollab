import type { Response } from "express";
import { env } from "@/config/env";

export const REFRESH_COOKIE_NAME = "refreshToken";
export const ACCESS_COOKIE_NAME = "accessToken";

export const CookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: env.isProduction,
} as const;

const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000;
const FIFTEEN_MINUTES = 15 * 60 * 1000;

export function setRefreshCookie(res: Response, refreshToken: string) {
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    ...CookieOptions,
    maxAge: SEVEN_DAYS,
  });
}

export function setAccessCookie(res: Response, accessToken: string) {
  res.cookie(ACCESS_COOKIE_NAME, accessToken, {
    ...CookieOptions,
    maxAge: FIFTEEN_MINUTES,
  });
}
