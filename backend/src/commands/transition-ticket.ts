import { Types } from "mongoose";
import type { TicketTransitionAttrs } from "../models/ticket-transition-model";
import {
  executeSerializedCommand,
  type CommandReceiptTransaction
} from "./serialized-command";
import {
  getNextTicketStatus,
  TicketStatus,
  type TicketEvent,
} from "../domain/ticket-state";

export interface TransitionTicketInput {
  ticketId: string;
  commandId: string;
  event: TicketEvent;
  byUserId?: Types.ObjectId | null;
  reason?: string;
  at?: Date;
}

export interface TicketSnapshot {
  dayId: string;
  status: TicketStatus;
}

export interface ConditionalTicketUpdate {
  ticketId: string;
  expectedStatus: TicketStatus;
  nextStatus: TicketStatus;
  at: Date;
}

export interface TicketTransitionFields {
  status: TicketStatus;
  calledAt?: Date;
  startedAt?: Date;
  endedAt?: Date;
  activePatient?: boolean;
}

export function getTicketTransitionFields(
  status: TicketStatus,
  at: Date
): TicketTransitionFields {
  const fields: TicketTransitionFields = { status };
  if (status === TicketStatus.Called) {
    fields.calledAt = at;
  } else if (status === TicketStatus.InConsultation) {
    fields.startedAt = at;
  } else if (status === TicketStatus.Completed) {
    fields.endedAt = at;
    fields.activePatient = false;
  } else if (status === TicketStatus.Absent) {
    fields.activePatient = false;
  }

  return fields;
}

export interface TransitionTicketDependencies {
  runWithDayLock<T>(
    dayId: string,
    operation: (signal: AbortSignal) => Promise<T>
  ): Promise<T>;
  findTicket(ticketId: string): Promise<TicketSnapshot | null>;
  runInTransaction<T>(
    operation: (transaction: TransitionTicketTransaction) => Promise<T>
  ): Promise<T>;
}

export interface TransitionTicketTransaction
  extends CommandReceiptTransaction {
  findTicket(ticketId: string): Promise<TicketSnapshot | null>;
  updateTicket(
    update: ConditionalTicketUpdate
  ): Promise<{ modifiedCount: number }>;
  writeAudit(record: TicketTransitionAttrs): Promise<void>;
}

export class TicketNotFoundError extends Error {
  constructor(ticketId: string) {
    super(`Ticket not found: ${ticketId}`);
    this.name = "TicketNotFoundError";
  }
}

export class ConcurrentTicketTransitionError extends Error {
  constructor(ticketId: string) {
    super(`Ticket changed before its transition could be applied: ${ticketId}`);
    this.name = "ConcurrentTicketTransitionError";
  }
}

const COMMAND_TYPE = "ticket-transition";

function isTicketSnapshotForDay(
  value: unknown,
  dayId: string
): value is TicketSnapshot {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  if (!("dayId" in value) || !("status" in value)) {
    return false;
  }

  const { dayId: resultDayId, status } = value;
  return (
    typeof resultDayId === "string" &&
    resultDayId === dayId &&
    Object.values(TicketStatus).some((candidate) => candidate === status)
  );
}

export function createTransitionTicket(
  dependencies: TransitionTicketDependencies
): (input: TransitionTicketInput) => Promise<TicketSnapshot> {
  return async (input) => {
    if (input.at && !Number.isFinite(input.at.getTime())) {
      throw new RangeError("Transition time must be a valid date");
    }

    const snapshot = await dependencies.findTicket(input.ticketId);
    if (!snapshot) {
      throw new TicketNotFoundError(input.ticketId);
    }

    return executeSerializedCommand({
      dayId: snapshot.dayId,
      commandId: input.commandId,
      commandType: COMMAND_TYPE,
      payload: {
        ticketId: input.ticketId,
        event: input.event,
        byUserId: input.byUserId?.toString() ?? null,
        reason: input.reason ?? null,
        at: input.at?.toISOString() ?? null
      },
      runWithDayLock: dependencies.runWithDayLock,
      runInTransaction: dependencies.runInTransaction,
      isResult: (value): value is TicketSnapshot =>
        isTicketSnapshotForDay(value, snapshot.dayId),
      execute: async (transaction, signal) => {
        const ticket = await transaction.findTicket(input.ticketId);
        if (!ticket) {
          throw new TicketNotFoundError(input.ticketId);
        }
        if (signal.aborted) {
          throw signal.reason;
        }
        if (ticket.dayId !== snapshot.dayId) {
          throw new Error("Ticket consultation day changed while acquiring its lock");
        }

        const nextStatus = getNextTicketStatus(ticket.status, input.event);
        const at = input.at ?? new Date();
        const update = await transaction.updateTicket({
          ticketId: input.ticketId,
          expectedStatus: ticket.status,
          nextStatus,
          at
        });
        if (update.modifiedCount !== 1) {
          throw new ConcurrentTicketTransitionError(input.ticketId);
        }
        if (signal.aborted) {
          throw signal.reason;
        }

        await transaction.writeAudit({
          ticketId: new Types.ObjectId(input.ticketId),
          from: ticket.status,
          to: nextStatus,
          byUserId: input.byUserId ?? null,
          at,
          reason: input.reason
        });

        const result = { dayId: ticket.dayId, status: nextStatus };
        return result;
      }
    });
  };
}
