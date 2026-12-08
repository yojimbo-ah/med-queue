import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { config } from "./config";
import { createHealthController } from "./controllers/health/health.controller";
import { natsWrapper } from "./infrastructure/nats-wrapper";
import { authRouter } from "./routes/auth.routes";

export function createApp() {
  const app = express();
  const health = createHealthController(() => natsWrapper.isConnected);

  app.use(helmet());
  app.use(cors({ origin: config.frontendOrigin, credentials: true }));
  app.use(express.json());
  app.use(cookieParser());
  app.get("/healthz", health.health);
  app.get("/readyz", health.readiness);
  app.use("/api/auth", authRouter);

  return app;
}
