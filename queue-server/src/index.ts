import express from "express";
import { createServer } from "http";
import { config } from "./config";
import { ticketQueue } from "./queues/ticket-queue";
import { natsWrapper } from "./nats-wrapper";

async function start(): Promise<void> {
  try {
    await natsWrapper.connect(config.natsClusterId, config.natsClientId, {
      url: config.natsUrl
    });

    const app = express();

    app.get("/healthz", (_request, response) => {
      response.status(200).json({ status: "ok" });
    });

    app.get("/readyz", (_request, response) => {
      const redisReady = ticketQueue.client.status === "ready";
      const natsReady = natsWrapper.isConnected;
      const ready = redisReady && natsReady;

      response.status(ready ? 200 : 503).json({
        status: ready ? "ok" : "not_ready",
        checks: { redis: redisReady, nats: natsReady }
      });
    });

    const server = createServer(app);
    natsWrapper.client.on("close", () => {
      if (natsWrapper.isClosing) {
        return;
      }
      console.error("NATS Streaming connection closed");
      process.exit(1);
    });
    server.listen(config.port, () => {
      console.log(`Queue server listening on port ${config.port}`);
    });

    const shutdown = async () => {
      server.close();
      await ticketQueue.close();
      natsWrapper.close();
    };

    process.once("SIGINT", shutdown);
    process.once("SIGTERM", shutdown);
  } catch (error) {
    await ticketQueue.close();
    natsWrapper.close();
    throw error;
  }
}

start().catch((error: unknown) => {
  console.error("Queue server startup failed", error);
  void ticketQueue.close();
  process.exitCode = 1;
});
