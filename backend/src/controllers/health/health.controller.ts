import type { RequestHandler } from "express";
import mongoose from "mongoose";
// these are used by kubernetes to know the health of the services
// (the setup rely on kubernetes as the orchestartor of the services )

// the health and the readinness probe 
// they are indentified by there route inside the config files 
// with how kubernetes should react to data received by them 
export function createHealthController(
  isNatsConnected: () => boolean,
  isRedisConnected: () => boolean
) {
  const health: RequestHandler = (_request, response) => {
    response.status(200).json({ status: "ok" });
  };

  const readiness: RequestHandler = (_request, response) => {
    const mongoReady = mongoose.connection.readyState === 1;
    const natsReady = isNatsConnected();
    const redisReady = isRedisConnected();
    const ready = mongoReady && natsReady && redisReady;

    response.status(ready ? 200 : 503).json({
      status: ready ? "ok" : "not_ready",
      checks: { mongo: mongoReady, nats: natsReady, redis: redisReady }
    });
  };

  return { health, readiness };
}
