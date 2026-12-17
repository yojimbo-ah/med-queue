import type { ClientSession } from "mongoose";
import { Ticket } from "../models/ticket-model";
import { TicketTransition } from "../models/ticket-transition-model";
import { dayCommandLock } from "../infrastructure/day-command-lock";
import { runInMongoCommandTransaction } from "../infrastructure/mongo-command-transaction";
import {
  createTransitionTicket,
  getTicketTransitionFields,
  type TransitionTicketDependencies,
  type TransitionTicketTransaction
} from "./transition-ticket";

async function findTicket(
  ticketId: string,
  session?: ClientSession
) {
  const query = Ticket.findById(ticketId).select("dayId status");
  if (session) {
    query.session(session);
  }
  const ticket = await query.lean().exec();
  return ticket
    ? { dayId: ticket.dayId.toString(), status: ticket.status }
    : null;
}

async function runInTransaction<T>(
  operation: (transaction: TransitionTicketTransaction) => Promise<T>
): Promise<T> {
  return runInMongoCommandTransaction((mongoTransaction) =>
    operation({
      ...mongoTransaction,
      findTicket: (ticketId) =>
        findTicket(ticketId, mongoTransaction.session),
      updateTicket: async ({ ticketId, expectedStatus, nextStatus, at }) => {
        const update = await Ticket.updateOne(
          { _id: ticketId, status: expectedStatus },
          { $set: getTicketTransitionFields(nextStatus, at) },
          { session: mongoTransaction.session }
        ).exec();
        return { modifiedCount: update.modifiedCount };
      },
      writeAudit: async (record) => {
        await TicketTransition.build(record).save({
          session: mongoTransaction.session
        });
      }
    })
  );
}

const dependencies: TransitionTicketDependencies = {
  runWithDayLock: (dayId, operation) =>
    dayCommandLock.run(dayId, operation),
  findTicket: (ticketId) => findTicket(ticketId),
  runInTransaction
};

export const transitionTicket = createTransitionTicket(dependencies);
