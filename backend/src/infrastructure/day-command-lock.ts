import { redisClient } from "./redis-client";
import { createDayCommandLock } from "../commands/day-command-lock";

export const dayCommandLock = createDayCommandLock({
  set: (key, value, expiryMode, milliseconds, condition) =>
    redisClient.set(key, value, expiryMode, milliseconds, condition),
  eval: async (script, keyCount, ...args) => {
    const result = await redisClient.eval(script, keyCount, ...args);
    if (typeof result !== "number") {
      throw new TypeError("Redis returned an invalid lock operation result");
    }
    return result;
  }
});
