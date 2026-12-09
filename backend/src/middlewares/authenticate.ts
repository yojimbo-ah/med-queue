import type { RequestHandler } from "express";
import type { UserRole } from "@med-queue/common";
import { ACCESS_COOKIE } from "../controllers/auth/auth-utils";
import { verifyAccessToken } from "../services/auth-tokens";

declare global {
  namespace Express {
    interface Request {
      currentUser?: {
        id: string;
        role: UserRole;
      };
    }
  }
}

export const authenticate: RequestHandler = (request, response, next) => {
  const accessToken = request.cookies[ACCESS_COOKIE];
  if (typeof accessToken !== "string") {
    response.status(401).json({ error: "Authentication required" });
    return;
  }

  const claims = verifyAccessToken(accessToken);
  if (!claims) {
    response.status(401).json({ error: "Invalid or expired access token" });
    return;
  }

  request.currentUser = { id: claims.sub, role: claims.role };
  next();
};
