import type { RequestHandler } from "express";
import User from "../../models/user-model";
import { verifyRefreshToken } from "../../services/auth-tokens";
import {
  asyncHandler,
  clearAuthCookies,
  REFRESH_COOKIE
} from "./auth-utils";

export const logout: RequestHandler = asyncHandler(async (request, response) => {
  const refreshToken = request.cookies[REFRESH_COOKIE];
  if (typeof refreshToken === "string") {
    const claims = verifyRefreshToken(refreshToken);
    if (claims) {
      await User.updateOne(
        {
          _id: claims.sub,
          [`refreshTokenIds.${claims.jti}`]: true
        },
        { $unset: { [`refreshTokenIds.${claims.jti}`]: 1 } }
      );
    }
  }

  clearAuthCookies(response);
  response.status(204).end();
});
