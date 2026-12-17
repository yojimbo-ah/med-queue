import assert from "node:assert/strict";
import test from "node:test";
import { createDayCommandLock } from "./day-command-lock";

class FakeRedis {
  private readonly locks = new Map<string, string>();

  set(
    key: string,
    value: string,
    _expiryMode: "PX",
    _milliseconds: number,
    _condition: "NX"
  ): Promise<string | null> {
    if (this.locks.has(key)) {
      return Promise.resolve(null);
    }
    this.locks.set(key, value);
    return Promise.resolve("OK");
  }

  eval(
    script: string,
    _keyCount: number,
    ...args: Array<string | number>
  ): Promise<number> {
    const key = args[0];
    const token = args[1];
    if (typeof key !== "string" || typeof token !== "string") {
      return Promise.resolve(0);
    }
    if (this.locks.get(key) !== token) {
      return Promise.resolve(0);
    }
    if (script.includes("pexpire")) {
      return Promise.resolve(1);
    }
    this.locks.delete(key);
    return Promise.resolve(1);
  }
}

function delay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

test("serializes operations for the same consultation day", async () => {
  const lock = createDayCommandLock(new FakeRedis(), {
    leaseMs: 90,
    acquireTimeoutMs: 500,
    retryDelayMs: 2
  });
  let activeOperations = 0;
  let maximumConcurrentOperations = 0;

  await Promise.all(
    Array.from({ length: 3 }, () =>
      lock.run("day-1", async () => {
        activeOperations += 1;
        maximumConcurrentOperations = Math.max(
          maximumConcurrentOperations,
          activeOperations
        );
        await delay(15);
        activeOperations -= 1;
      })
    )
  );

  assert.equal(maximumConcurrentOperations, 1);
});

test("allows operations for different consultation days to run concurrently", async () => {
  const lock = createDayCommandLock(new FakeRedis(), {
    leaseMs: 90,
    acquireTimeoutMs: 500,
    retryDelayMs: 2
  });
  let activeOperations = 0;
  let maximumConcurrentOperations = 0;

  await Promise.all(
    ["day-1", "day-2"].map((dayId) =>
      lock.run(dayId, async () => {
        activeOperations += 1;
        maximumConcurrentOperations = Math.max(
          maximumConcurrentOperations,
          activeOperations
        );
        await delay(15);
        activeOperations -= 1;
      })
    )
  );

  assert.equal(maximumConcurrentOperations, 2);
});

test("renews the lock lease while a command is running", async () => {
  const lock = createDayCommandLock(new FakeRedis(), {
    leaseMs: 30,
    acquireTimeoutMs: 500,
    retryDelayMs: 2
  });
  let signal: AbortSignal | undefined;

  await lock.run("day-1", async (commandSignal) => {
    signal = commandSignal;
    await delay(80);
  });

  assert.equal(signal?.aborted, false);
});
