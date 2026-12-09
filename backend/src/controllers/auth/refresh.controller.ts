import type { RequestHandler } from "express";
import User from "../../models/user-model";
import { newRefreshTokenId, verifyRefreshToken } from "../../services/auth-tokens";
import {
  asyncHandler,
  clearAuthCookies,
  REFRESH_COOKIE,
  setAuthCookies,
  userResponse
} from "./auth-utils";

export const refresh: RequestHandler = asyncHandler(async (request, response) => {
  const refreshToken = request.cookies[REFRESH_COOKIE];
  if (typeof refreshToken !== "string") {
    clearAuthCookies(response);
    response.status(401).json({ error: "Refresh token is required" });
    return;
  }

  const claims = verifyRefreshToken(refreshToken);
  if (!claims) {
    clearAuthCookies(response);
    response.status(401).json({ error: "Invalid refresh token" });
    return;
  }

  const nextTokenId = newRefreshTokenId();
  const user = await User.findOneAndUpdate(
    {
      _id: claims.sub,
      [`refreshTokenIds.${claims.jti}`]: true
    },
    {
      $set: { [`refreshTokenIds.${nextTokenId}`]: true },
      $unset: { [`refreshTokenIds.${claims.jti}`]: 1 }
    },
    { new: true }
  );

  if (!user) {
    clearAuthCookies(response);
    response.status(401).json({ error: "Refresh token is no longer valid" });
    return;
  }

  setAuthCookies(response, user.id, user.role, nextTokenId);
  response.status(200).json({ user: userResponse(user) });
});
