import type { RequestHandler } from "express";
import User from "../../models/user-model";
import { Password } from "../../services/password";
import { newRefreshTokenId } from "../../services/auth-tokens";
import { asyncHandler, setAuthCookies, userResponse } from "./auth-utils";

export const login: RequestHandler = asyncHandler(async (request, response) => {
  const user = await User.findOne({
    email: request.body.email.trim().toLowerCase()
  }).select("+password +refreshTokenIds");

  if (!user || !(await Password.toCompare(user.password, request.body.password))) {
    response.status(401).json({ error: "Invalid email or password" });
    return;
  }

  const refreshTokenId = newRefreshTokenId();
  user.refreshTokenIds.set(refreshTokenId, true);
  await user.save();

  setAuthCookies(response, user.id, user.role, refreshTokenId);
  response.status(200).json({ user: userResponse(user) });
});
