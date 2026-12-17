import { randomUUID } from "crypto";

const RENEW_LOCK_SCRIPT =
  "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('pexpire', KEYS[1], ARGV[2]) else return 0 end";
const RELEASE_LOCK_SCRIPT =
  "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end";

export class DayCommandLockTimeoutError extends Error {
  constructor(dayId: string) {
    super(`Timed out waiting for the consultation-day lock: ${dayId}`);
    this.name = "DayCommandLockTimeoutError";
  }
}

export class DayCommandLockLostError extends Error {
  constructor(dayId: string) {
    super(`Lost the consultation-day lock: ${dayId}`);
    this.name = "DayCommandLockLostError";
  }
}

export interface DayCommandLockOptions {
  leaseMs?: number;
  acquireTimeoutMs?: number;
  retryDelayMs?: number;
}

export interface DayCommandLock {
  run<T>(
    dayId: string,
    operation: (signal: AbortSignal) => Promise<T>
  ): Promise<T>;
}

export interface RedisLockClient {
  set(
    key: string,
    value: string,
    expiryMode: "PX",
    milliseconds: number,
    condition: "NX"
  ): Promise<string | null>;
  eval(
    script: string,
    keyCount: number,
    ...args: Array<string | number>
  ): Promise<number>;
}

export function createDayCommandLock(
  redis: RedisLockClient,
  options: DayCommandLockOptions = {}
): DayCommandLock {
  const leaseMs = options.leaseMs ?? 30_000;
  const acquireTimeoutMs = options.acquireTimeoutMs ?? 10_000;
  const retryDelayMs = options.retryDelayMs ?? 50;

  if (
    !Number.isInteger(leaseMs) ||
    leaseMs < 3 ||
    !Number.isInteger(acquireTimeoutMs) ||
    acquireTimeoutMs < 0 ||
    !Number.isInteger(retryDelayMs) ||
    retryDelayMs < 1
  ) {
    throw new RangeError("Invalid consultation-day lock timing options");
  }

  return {
    async run<T>(
      dayId: string,
      operation: (signal: AbortSignal) => Promise<T>
    ): Promise<T> {
      if (!dayId) {
        throw new TypeError("A consultation day ID is required for locking");
      }

      const key = `medqueue:day-command:${dayId}`;
      const token = randomUUID();
      const deadline = Date.now() + acquireTimeoutMs;
      let acquired = false;

      while (!acquired) {
        acquired = (await redis.set(key, token, "PX", leaseMs, "NX")) === "OK";
        if (acquired) {
          break;
        }

        const remainingMs = deadline - Date.now();
        if (remainingMs <= 0) {
          throw new DayCommandLockTimeoutError(dayId);
        }

        await new Promise<void>((resolve) =>
          setTimeout(resolve, Math.min(retryDelayMs, remainingMs))
        );
      }

      const controller = new AbortController();
      const renewalIntervalMs = Math.max(1, Math.floor(leaseMs / 3));
      let renewalTimer: NodeJS.Timeout | undefined;
      let renewalInFlight: Promise<void> | undefined;
      let releasing = false;

      const scheduleRenewal = () => {
        renewalTimer = setTimeout(() => {
          renewalInFlight = (async () => {
            try {
              const renewed = await redis.eval(
                RENEW_LOCK_SCRIPT,
                1,
                key,
                token,
                leaseMs
              );
              if (renewed !== 1) {
                controller.abort(new DayCommandLockLostError(dayId));
              }
            } catch (error) {
              controller.abort(error);
            } finally {
              renewalInFlight = undefined;
              if (!releasing && !controller.signal.aborted) {
                scheduleRenewal();
              }
            }
          })();
        }, renewalIntervalMs);
        renewalTimer.unref();
      };

      scheduleRenewal();
      let operationError: unknown;
      let operationFailed = false;
      try {
        const result = await operation(controller.signal);
        if (controller.signal.aborted) {
          throw controller.signal.reason;
        }
        return result;
      } catch (error) {
        operationFailed = true;
        operationError = error;
        throw error;
      } finally {
        releasing = true;
        if (renewalTimer) {
          clearTimeout(renewalTimer);
        }
        if (renewalInFlight) {
          await renewalInFlight;
        }

        try {
          const released = await redis.eval(
            RELEASE_LOCK_SCRIPT,
            1,
            key,
            token
          );
          if (released !== 1 && !operationFailed) {
            throw new DayCommandLockLostError(dayId);
          }
        } catch (releaseError) {
          if (!operationFailed) {
            throw releaseError;
          }
          throw new AggregateError(
            [operationError, releaseError],
            `Command failed and the consultation-day lock could not be released: ${dayId}`
          );
        }
      }
    }
  };
}
