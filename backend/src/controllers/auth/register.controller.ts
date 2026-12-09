import type { RequestHandler } from "express";
import User, { type UserAttrs } from "../../models/user-model";
import { newRefreshTokenId } from "../../services/auth-tokens";
import {
  asyncHandler,
  isDuplicateEmailError,
  setAuthCookies,
  userResponse
} from "./auth-utils";

export const register: RequestHandler = asyncHandler(async (request, response) => {
  const attrs: UserAttrs = {
    firstName: request.body.firstName,
    lastName: request.body.lastName,
    email: request.body.email.trim().toLowerCase(),
    password: request.body.password,
    phoneNumber: request.body.phoneNumber
  };
  const user = User.build(attrs);
  const refreshTokenId = newRefreshTokenId();
  user.refreshTokenIds.set(refreshTokenId, true);

  try {
    await user.save();
  } catch (error) {
    if (isDuplicateEmailError(error)) {
      response.status(409).json({ error: "An account with this email already exists" });
      return;
    }

    throw error;
  }

  setAuthCookies(response, user.id, user.role, refreshTokenId);
  response.status(201).json({ user: userResponse(user) });
});
