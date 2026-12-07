import "dotenv/config";

export const config = {
  port: Number(process.env.PORT ?? 3000),
  redisHost: process.env.REDIS_HOST ?? "localhost",
  redisPort: Number(process.env.REDIS_PORT ?? 6379),
  natsUrl: process.env.NATS_URL ?? "nats://localhost:4222"
};
