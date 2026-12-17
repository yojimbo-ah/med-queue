import { Types } from "mongoose";
import {
  ConsultationDayStatus,
  ConsultationTicketStatus,
  TicketMotif,
  TicketPriority
} from "@med-queue/common";
import type { TicketAttrs } from "../models/ticket-model";
import {
  executeSerializedCommand,
  type CommandReceiptTransaction
} from "./serialized-command";

export interface CreateTicketInput {
  dayId: string;
  patientId: string;
  commandId: string;
  motif: TicketMotif;
}

export interface CreatedTicketSnapshot {
  ticketId: string;
  dayId: string;
  seq: number;
  status: ConsultationTicketStatus.Waiting;
}

export interface TicketCreationDay {
  clinicId: string;
  doctorId: string;
  status: ConsultationDayStatus;
  capacity?: number;
  clinicDefaultDailyCapacity?: number;
}

export interface CreateTicketTransaction extends CommandReceiptTransaction {
  findDay(dayId: string): Promise<TicketCreationDay | null>;
  hasActivePatientTicket(dayId: string, patientId: string): Promise<boolean>;
  getDurationMin(
    clinicId: string,
    doctorId: string,
    motif: TicketMotif
  ): Promise<number | null>;
  countNonEmergencyTickets(dayId: string): Promise<number>;
  allocateSequence(dayId: string): Promise<number | null>;
  insertTicket(attrs: TicketAttrs): Promise<string>;
}

export interface CreateTicketDependencies {
  runWithDayLock<T>(
    dayId: string,
    operation: (signal: AbortSignal) => Promise<T>
  ): Promise<T>;
  runInTransaction<T>(
    operation: (transaction: CreateTicketTransaction) => Promise<T>
  ): Promise<T>;
}

export class ConsultationDayNotFoundError extends Error {
  constructor(dayId: string) {
    super(`Consultation day not found: ${dayId}`);
    this.name = "ConsultationDayNotFoundError";
  }
}

export class ConsultationDayClosedError extends Error {
  constructor(dayId: string) {
    super(`Consultation day is not open: ${dayId}`);
    this.name = "ConsultationDayClosedError";
  }
}

export class DailyTicketCapacityReachedError extends Error {
  constructor(dayId: string) {
    super(`Daily ticket capacity reached for consultation day: ${dayId}`);
    this.name = "DailyTicketCapacityReachedError";
  }
}

export class ActivePatientTicketExistsError extends Error {
  constructor(dayId: string) {
    super(`Patient already has an active ticket for consultation day: ${dayId}`);
    this.name = "ActivePatientTicketExistsError";
  }
}

export class TicketDurationUnavailableError extends Error {
  constructor() {
    super("Could not determine a valid ticket duration for this consultation");
    this.name = "TicketDurationUnavailableError";
  }
}

function isCreatedTicketSnapshotForDay(
  value: unknown,
  dayId: string
): value is CreatedTicketSnapshot {
  if (
    typeof value !== "object" ||
    value === null ||
    !("ticketId" in value) ||
    !("dayId" in value) ||
    !("seq" in value) ||
    !("status" in value)
  ) {
    return false;
  }

  const { ticketId, dayId: resultDayId, seq, status } = value;
  return (
    typeof ticketId === "string" &&
    resultDayId === dayId &&
    typeof seq === "number" &&
    Number.isInteger(seq) &&
    seq > 0 &&
    status === ConsultationTicketStatus.Waiting
  );
}

export function createTicketCommand(
  dependencies: CreateTicketDependencies
): (input: CreateTicketInput) => Promise<CreatedTicketSnapshot> {
  return (input) => {
    if (!Types.ObjectId.isValid(input.dayId)) {
      throw new TypeError("A valid consultation day ID is required");
    }
    if (!Types.ObjectId.isValid(input.patientId)) {
      throw new TypeError("A valid patient ID is required");
    }
    if (!Object.values(TicketMotif).some((motif) => motif === input.motif)) {
      throw new TypeError("A valid ticket motif is required");
    }

    const dayId = new Types.ObjectId(input.dayId).toString();
    const patientId = new Types.ObjectId(input.patientId).toString();

    return executeSerializedCommand({
      dayId,
      commandId: input.commandId,
      commandType: "ticket-create",
      payload: { patientId, motif: input.motif },
      runWithDayLock: dependencies.runWithDayLock,
      runInTransaction: dependencies.runInTransaction,
      isResult: (value): value is CreatedTicketSnapshot =>
        isCreatedTicketSnapshotForDay(value, dayId),
      execute: async (transaction) => {
        const day = await transaction.findDay(dayId);
        if (!day) {
          throw new ConsultationDayNotFoundError(dayId);
        }
        if (day.status !== ConsultationDayStatus.Open) {
          throw new ConsultationDayClosedError(dayId);
        }
        if (await transaction.hasActivePatientTicket(dayId, patientId)) {
          throw new ActivePatientTicketExistsError(dayId);
        }

        const durationMin = await transaction.getDurationMin(
          day.clinicId,
          day.doctorId,
          input.motif
        );
        if (
          durationMin === null ||
          !Number.isFinite(durationMin) ||
          durationMin < 1
        ) {
          throw new TicketDurationUnavailableError();
        }

        const capacity = day.capacity ?? day.clinicDefaultDailyCapacity;
        if (
          input.motif !== TicketMotif.Urgence &&
          capacity !== undefined
        ) {
          if (!Number.isInteger(capacity) || capacity < 1) {
            throw new RangeError("Daily ticket capacity must be a positive integer");
          }
          const currentCount =
            await transaction.countNonEmergencyTickets(dayId);
          if (currentCount >= capacity) {
            throw new DailyTicketCapacityReachedError(dayId);
          }
        }

        const seq = await transaction.allocateSequence(dayId);
        if (seq === null) {
          throw new ConsultationDayClosedError(dayId);
        }

        const isEmergency = input.motif === TicketMotif.Urgence;
        const ticketId = await transaction.insertTicket({
          dayId: new Types.ObjectId(dayId),
          patientId: new Types.ObjectId(patientId),
          seq,
          motif: input.motif,
          priority: isEmergency ? TicketPriority.Urgence : TicketPriority.Normal,
          priorityRank: isEmergency ? 0 : 1,
          durationMin,
          status: ConsultationTicketStatus.Waiting,
          activePatient: true,
          arrived: false
        });

        return {
          ticketId,
          dayId,
          seq,
          status: ConsultationTicketStatus.Waiting
        };
      }
    });
  };
}
