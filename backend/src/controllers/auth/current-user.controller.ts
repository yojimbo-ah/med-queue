import type { RequestHandler } from "express";
import User from "../../models/user-model";
import { asyncHandler, userResponse } from "./auth-utils";

export const currentUser: RequestHandler = asyncHandler(async (request, response) => {
  const userId = request.currentUser?.id;
  if (!userId) {
    response.status(401).json({ error: "Authentication required" });
    return;
  }

  const user = await User.findById(userId);
  if (!user) {
    response.status(401).json({ error: "Account no longer exists" });
    return;
  }

  response.status(200).json({ user: userResponse(user) });
});
