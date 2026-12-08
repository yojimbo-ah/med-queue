import "dotenv/config";

export const config = {
  port: Number(process.env.PORT ?? 3000),
  redisHost: process.env.REDIS_HOST ?? "localhost",
  redisPort: Number(process.env.REDIS_PORT ?? 6379),
  natsUrl: process.env.NATS_URL ?? "nats://localhost:4222",
  natsClusterId: process.env.NATS_CLUSTER_ID ?? "med-queue",
  natsClientId: process.env.NATS_CLIENT_ID ??
    `med-queue-queue-server-${process.env.HOSTNAME ?? "local"}-${process.pid}`
};
