import type { Server as HttpServer } from "http";
import { parse } from "cookie";
import { Server } from "socket.io";
import type { UserRole } from "@med-queue/common";
import { config } from "../config";
import { ACCESS_COOKIE } from "../controllers/auth/auth-utils";
import { verifyAccessToken } from "../services/auth-tokens";

declare module "socket.io" {
  interface SocketData {
    user: {
      id: string;
      role: UserRole;
    };
  }
}

export function initializeSocketServer(httpServer: HttpServer): Server {
  const io = new Server(httpServer, {
    cors: {
      origin: config.frontendOrigin,
      credentials: true
    },
    allowRequest: (request, callback) => {
      const origin = request.headers.origin;
      callback(null, !origin || origin === config.frontendOrigin);
    }
  });

  io.use((socket, next) => {
    const cookieHeader = socket.handshake.headers.cookie ?? "";
    const accessToken = parse(cookieHeader)[ACCESS_COOKIE];
    if (!accessToken) {
      next(new Error("Authentication required"));
      return;
    }

    const claims = verifyAccessToken(accessToken);
    if (!claims) {
      next(new Error("Invalid or expired access token"));
      return;
    }

    socket.data.user = { id: claims.sub, role: claims.role };
    const expiresIn = Math.max(0, claims.exp * 1000 - Date.now());
    const expiryTimer = setTimeout(() => socket.disconnect(true), expiresIn);
    expiryTimer.unref();
    socket.once("disconnect", () => clearTimeout(expiryTimer));
    next();
  });

  io.on("connection", (socket) => {
    void socket.join(`user:${socket.data.user.id}`);
  });

  return io;
}
