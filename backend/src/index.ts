import { createServer } from "http";
import mongoose from "mongoose";
import { config } from "./config";
import { createApp } from "./app";
import { natsWrapper } from "./infrastructure/nats-wrapper";
import { redisClient } from "./infrastructure/redis-client";
import { initializeSocketServer } from "./infrastructure/socket-io";

async function start(): Promise<void> {
  try {
    await mongoose.connect(config.mongoUri);
    await redisClient.connect();
    await redisClient.ping();

    await natsWrapper.connect(config.natsClusterId, config.natsClientId, {
      url: config.natsUrl ,
      maxReconnectAttempts : -1 ,
      reconnectTimeWait : 2000 ,
      waitOnFirstConnect : true
    });

    const server = createServer(createApp());
    const io = initializeSocketServer(server);
    natsWrapper.client.on("close", () => {
      if (natsWrapper.isClosing) {
        return;
      }
      console.error("NATS Streaming connection closed");
      process.exit(1);
    });
    server.listen(config.port, () => {
      console.log(`Backend listening on port ${config.port}`);
    });

    const shutdown = async () => {
      await new Promise<void>((resolve) => {
        io.close(() => resolve());
      });
      await redisClient.quit();
      await mongoose.disconnect();
      natsWrapper.close();
    };

    process.once("SIGINT", shutdown);
    process.once("SIGTERM", shutdown);

  } catch (error) {
    redisClient.disconnect();
    await mongoose.disconnect();
    natsWrapper.close();
    throw error;
  }
}

start().catch((error: unknown) => {
  console.error("Backend startup failed", error);
  process.exitCode = 1;
});
