import Redis from "ioredis";
import { config } from "../config";

export const redisClient = new Redis({
  host: config.redisHost,
  port: config.redisPort,
  lazyConnect: true
});

redisClient.on("error", (error) => {
  console.error("Redis connection error", error);
});
