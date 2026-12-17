import mongoose, { type ClientSession } from "mongoose";
import { CommandReceipt } from "../models/command-receipt-model";
import type { CommandReceiptTransaction } from "../commands/serialized-command";

export interface MongoCommandTransaction extends CommandReceiptTransaction {
  session: ClientSession;
}

export async function runInMongoCommandTransaction<T>(
  operation: (transaction: MongoCommandTransaction) => Promise<T>
): Promise<T> {
  const session = await mongoose.startSession();
  let hasResult = false;
  let result!: T;

  try {
    await session.withTransaction(async () => {
      result = await operation({
        session,
        findReceipt: async (dayId, commandId) => {
          const receipt = await CommandReceipt.findOne({
            consultationDayId: dayId,
            commandId
          })
            .session(session)
            .lean()
            .exec();
          return receipt
            ? {
                commandType: receipt.commandType,
                requestHash: receipt.requestHash,
                result: receipt.result
              }
            : null;
        },
        writeReceipt: async (receipt) => {
          await CommandReceipt.build(receipt).save({ session });
        }
      });
      hasResult = true;
      return result;
    });

    if (!hasResult) {
      throw new Error("Command transaction completed without a result");
    }
    return result;
  } finally {
    await session.endSession();
  }
}
