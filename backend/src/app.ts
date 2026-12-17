import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type ErrorRequestHandler } from "express";
import helmet from "helmet";
import { config } from "./config";
import { createHealthController } from "./controllers/health/health.controller";
import { natsWrapper } from "./infrastructure/nats-wrapper";
import { redisClient } from "./infrastructure/redis-client";
import { authRouter } from "./routes/auth.routes";
import { clinicRouter } from "./routes/clinic.routes";

export function createApp() {
  const app = express();
  const health = createHealthController(
    () => natsWrapper.isConnected,
    () => redisClient.status === "ready"
  );

  app.use(helmet());
  app.use(cors({ origin: config.frontendOrigin, credentials: true }));
  app.use(express.json());
  app.use(cookieParser());
  app.get("/healthz", health.health);
  app.get("/readyz", health.readiness);
  app.use("/api/auth", authRouter);
  app.use("/api/clinics", clinicRouter);
  const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
    console.error("Request failed", error);
    response.status(500).json({ error: "Internal server error" });
  };
  app.use(errorHandler);

  return app;
}
