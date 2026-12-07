import type { RequestHandler } from "express";
import mongoose from "mongoose";
import type { NatsConnection } from "@nats-io/transport-node";

export function createHealthController(nats: NatsConnection) {
  const health: RequestHandler = (_request, response) => {
    response.status(200).json({ status: "ok" });
  };

  const readiness: RequestHandler = (_request, response) => {
    const mongoReady = mongoose.connection.readyState === 1;
    const natsReady = !nats.isClosed();
    const ready = mongoReady && natsReady;

    response.status(ready ? 200 : 503).json({
      status: ready ? "ok" : "not_ready",
      checks: { mongo: mongoReady, nats: natsReady }
    });
  };

  return { health, readiness };
}
