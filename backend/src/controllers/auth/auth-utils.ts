import type { Request, RequestHandler, Response } from "express";
import type { UserRole } from "@med-queue/common";
import { config } from "../../config";
import {
  ACCESS_TOKEN_TTL_SECONDS,
  createAccessToken,
  createRefreshToken,
  REFRESH_TOKEN_TTL_SECONDS
} from "../../services/auth-tokens";

export const ACCESS_COOKIE = "accessToken";
export const REFRESH_COOKIE = "refreshToken";

function cookieOptions(maxAge: number, path: string) {
  return {
    httpOnly: true,
    secure: config.nodeEnv === "production",
    sameSite: "lax" as const,
    maxAge,
    path
  };
}

export function setAuthCookies(
  response: Response,
  userId: string,
  role: UserRole,
  refreshTokenId: string
): void {
  response.cookie(
    ACCESS_COOKIE,
    createAccessToken(userId, role),
    cookieOptions(ACCESS_TOKEN_TTL_SECONDS * 1000, "/")
  );
  response.cookie(
    REFRESH_COOKIE,
    createRefreshToken(userId, refreshTokenId),
    cookieOptions(REFRESH_TOKEN_TTL_SECONDS * 1000, "/api/auth")
  );
}

export function clearAuthCookies(response: Response): void {
  response.clearCookie(ACCESS_COOKIE, cookieOptions(0, "/"));
  response.clearCookie(REFRESH_COOKIE, cookieOptions(0, "/api/auth"));
}

export function userResponse(user: {
  _id: { toString(): string };
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
  role: UserRole;
}) {
  return {
    id: user._id.toString(),
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    phoneNumber: user.phoneNumber,
    role: user.role
  };
}

export function asyncHandler(
  handler: (request: Request, response: Response) => Promise<void>
): RequestHandler {
  return (request, response, next) => {
    void handler(request, response).catch(next);
  };
}

export function isDuplicateEmailError(error: unknown): boolean {
  return isDuplicateKeyError(error);
}

export function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  );
}
