import { createServer } from "http";
import mongoose from "mongoose";
import { config } from "./config";
import { createApp } from "./app";
import { connectToNats } from "./infrastructure/nats-connection";

async function start(): Promise<void> {
  const nats = await connectToNats();

  try {
    await mongoose.connect(config.mongoUri);
    const server = createServer(createApp(nats));

    server.listen(config.port, () => {
      console.log(`Backend listening on port ${config.port}`);
    });

    const shutdown = async () => {
      server.close();
      await mongoose.disconnect();
      await nats.close();
    };

    process.once("SIGINT", shutdown);
    process.once("SIGTERM", shutdown);
  } catch (error) {
    await nats.close();
    throw error;
  }
}

start().catch((error: unknown) => {
  console.error("Backend startup failed", error);
  process.exitCode = 1;
});
