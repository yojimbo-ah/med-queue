import { createHash } from "crypto";
import { Types } from "mongoose";
import type { CommandReceiptAttrs } from "../models/command-receipt-model";

export interface CommandReceiptSnapshot {
  commandType: string;
  requestHash: string;
  result: unknown;
}

export interface CommandReceiptTransaction {
  findReceipt(
    dayId: string,
    commandId: string
  ): Promise<CommandReceiptSnapshot | null>;
  writeReceipt(receipt: CommandReceiptAttrs): Promise<void>;
}

export class CommandIdConflictError extends Error {
  constructor(commandId: string) {
    super(`Command ID was already used for a different request: ${commandId}`);
    this.name = "CommandIdConflictError";
  }
}

export function validateCommandId(commandId: string): void {
  if (
    typeof commandId !== "string" ||
    commandId.length < 1 ||
    commandId.length > 128 ||
    commandId.trim() !== commandId
  ) {
    throw new TypeError("Command ID must contain 1 to 128 non-whitespace characters");
  }
}

function getRequestHash(commandType: string, payload: unknown): string {
  const serialized = JSON.stringify({ commandType, payload });
  if (serialized === undefined) {
    throw new TypeError("Command payload must be JSON serializable");
  }
  return createHash("sha256").update(serialized).digest("hex");
}

export interface ExecuteSerializedCommandOptions<
  Transaction extends CommandReceiptTransaction,
  Result
> {
  dayId: string;
  commandId: string;
  commandType: string;
  payload: unknown;
  runWithDayLock<T>(
    dayId: string,
    operation: (signal: AbortSignal) => Promise<T>
  ): Promise<T>;
  runInTransaction<T>(
    operation: (transaction: Transaction) => Promise<T>
  ): Promise<T>;
  isResult(value: unknown): value is Result;
  execute(
    transaction: Transaction,
    signal: AbortSignal
  ): Promise<Result>;
}

export function executeSerializedCommand<
  Transaction extends CommandReceiptTransaction,
  Result
>(
  options: ExecuteSerializedCommandOptions<Transaction, Result>
): Promise<Result> {
  validateCommandId(options.commandId);
  if (!options.commandType.trim()) {
    throw new TypeError("Command type is required");
  }

  const requestHash = getRequestHash(options.commandType, options.payload);
  return options.runWithDayLock(options.dayId, async (signal) => {
    if (signal.aborted) {
      throw signal.reason;
    }

    return options.runInTransaction(async (transaction) => {
      const receipt = await transaction.findReceipt(
        options.dayId,
        options.commandId
      );
      if (receipt) {
        if (
          receipt.commandType !== options.commandType ||
          receipt.requestHash !== requestHash
        ) {
          throw new CommandIdConflictError(options.commandId);
        }
        if (!options.isResult(receipt.result)) {
          throw new Error("Stored command receipt has an invalid result");
        }
        if (signal.aborted) {
          throw signal.reason;
        }
        return receipt.result;
      }

      const result = await options.execute(transaction, signal);
      if (signal.aborted) {
        throw signal.reason;
      }
      await transaction.writeReceipt({
        consultationDayId: new Types.ObjectId(options.dayId),
        commandId: options.commandId,
        commandType: options.commandType,
        requestHash,
        result
      });
      return result;
    });
  });
}
