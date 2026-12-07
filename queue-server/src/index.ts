import express from "express";
import { createServer } from "http";
import { config } from "./config";
import { connectToNats } from "./infrastructure/nats-connection";
import { ticketQueue } from "./queues/ticket-queue";

async function start(): Promise<void> {
  const nats = await connectToNats();
  const app = express();

  app.get("/healthz", (_request, response) => {
    response.status(200).json({ status: "ok" });
  });

  app.get("/readyz", (_request, response) => {
    const redisReady = ticketQueue.client.status === "ready";
    const natsReady = !nats.isClosed();
    const ready = redisReady && natsReady;

    response.status(ready ? 200 : 503).json({
      status: ready ? "ok" : "not_ready",
      checks: { redis: redisReady, nats: natsReady }
    });
  });

  const server = createServer(app);
  server.listen(config.port, () => {
    console.log(`Queue server listening on port ${config.port}`);
  });

  const shutdown = async () => {
    server.close();
    await ticketQueue.close();
    await nats.close();
  };

  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

start().catch((error: unknown) => {
  console.error("Queue server startup failed", error);
  void ticketQueue.close();
  process.exitCode = 1;
});
