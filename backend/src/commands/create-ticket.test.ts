import assert from "node:assert/strict";
import test from "node:test";
import { Types } from "mongoose";
import {
  ConsultationDayStatus,
  ConsultationTicketStatus,
  TicketMotif,
  TicketPriority
} from "@med-queue/common";
import type { TicketAttrs } from "../models/ticket-model";
import {
  ActivePatientTicketExistsError,
  ConsultationDayClosedError,
  DailyTicketCapacityReachedError,
  createTicketCommand,
  type CreateTicketDependencies,
  type CreateTicketTransaction,
  type TicketCreationDay
} from "./create-ticket";
import { CommandIdConflictError } from "./serialized-command";

interface FakeOptions {
  dayStatus?: ConsultationDayStatus;
  capacity?: number;
  clinicDefaultDailyCapacity?: number;
  nonEmergencyCount?: number;
  activePatientTicket?: boolean;
  durationMin?: number;
}

function makeDependencies(options: FakeOptions = {}) {
  const dayId = new Types.ObjectId().toString();
  const patientId = new Types.ObjectId().toString();
  const clinicId = new Types.ObjectId().toString();
  const doctorId = new Types.ObjectId().toString();
  const tickets: TicketAttrs[] = [];
  const receipts = new Map<
    string,
    { commandType: string; requestHash: string; result: unknown }
  >();
  let sequence = 0;
  let activePatientTicket = options.activePatientTicket ?? false;
  let countCalls = 0;

  const dependencies: CreateTicketDependencies = {
    async runWithDayLock(_lockedDayId, operation) {
      return operation(new AbortController().signal);
    },
    async runInTransaction(operation) {
      return operation({
        async findReceipt(receiptDayId, commandId) {
          return receipts.get(`${receiptDayId}:${commandId}`) ?? null;
        },
        async writeReceipt(receipt) {
          receipts.set(
            `${receipt.consultationDayId.toString()}:${receipt.commandId}`,
            {
              commandType: receipt.commandType,
              requestHash: receipt.requestHash,
              result: receipt.result
            }
          );
        },
        async findDay(): Promise<TicketCreationDay> {
          return {
            clinicId,
            doctorId,
            status: options.dayStatus ?? ConsultationDayStatus.Open,
            capacity: options.capacity,
            clinicDefaultDailyCapacity: options.clinicDefaultDailyCapacity
          };
        },
        async hasActivePatientTicket() {
          return activePatientTicket;
        },
        async getDurationMin() {
          return options.durationMin ?? 20;
        },
        async countNonEmergencyTickets() {
          countCalls += 1;
          return options.nonEmergencyCount ?? 0;
        },
        async allocateSequence() {
          sequence += 1;
          return sequence;
        },
        async insertTicket(attrs) {
          tickets.push(attrs);
          activePatientTicket = true;
          return new Types.ObjectId().toString();
        }
      } satisfies CreateTicketTransaction);
    }
  };

  return {
    command: createTicketCommand(dependencies),
    dayId,
    patientId,
    tickets,
    receipts,
    get sequence() {
      return sequence;
    },
    get countCalls() {
      return countCalls;
    }
  };
}

test("creates a normal ticket and replays its receipt without allocating again", async () => {
  const fake = makeDependencies({
    capacity: 2,
    durationMin: 30
  });
  const input = {
    dayId: fake.dayId,
    patientId: fake.patientId,
    commandId: "create-ticket-1",
    motif: TicketMotif.Consultation
  };

  const first = await fake.command(input);
  const retry = await fake.command(input);

  assert.deepEqual(retry, first);
  assert.equal(first.seq, 1);
  assert.equal(first.status, ConsultationTicketStatus.Waiting);
  assert.equal(fake.sequence, 1);
  assert.equal(fake.tickets.length, 1);
  assert.equal(fake.receipts.size, 1);
  assert.deepEqual(
    {
      priority: fake.tickets[0].priority,
      priorityRank: fake.tickets[0].priorityRank,
      durationMin: fake.tickets[0].durationMin
    },
    {
      priority: TicketPriority.Normal,
      priorityRank: 1,
      durationMin: 30
    }
  );
});

test("emergency tickets bypass daily capacity and receive emergency priority", async () => {
  const fake = makeDependencies({
    capacity: 1,
    nonEmergencyCount: 1
  });

  const result = await fake.command({
    dayId: fake.dayId,
    patientId: fake.patientId,
    commandId: "create-emergency-1",
    motif: TicketMotif.Urgence
  });

  assert.equal(result.seq, 1);
  assert.equal(fake.countCalls, 0);
  assert.equal(fake.tickets[0].priority, TicketPriority.Urgence);
  assert.equal(fake.tickets[0].priorityRank, 0);
});

test("rejects normal tickets at capacity without consuming a sequence number", async () => {
  const fake = makeDependencies({
    capacity: 1,
    nonEmergencyCount: 1
  });

  await assert.rejects(
    fake.command({
      dayId: fake.dayId,
      patientId: fake.patientId,
      commandId: "create-normal-1",
      motif: TicketMotif.Consultation
    }),
    DailyTicketCapacityReachedError
  );
  assert.equal(fake.sequence, 0);
  assert.equal(fake.tickets.length, 0);
  assert.equal(fake.receipts.size, 0);
});

test("rejects ticket creation for closed days and patients with active tickets", async () => {
  const closedDay = makeDependencies({
    dayStatus: ConsultationDayStatus.Closed
  });
  await assert.rejects(
    closedDay.command({
      dayId: closedDay.dayId,
      patientId: closedDay.patientId,
      commandId: "create-closed-1",
      motif: TicketMotif.Consultation
    }),
    ConsultationDayClosedError
  );

  const activePatient = makeDependencies({ activePatientTicket: true });
  await assert.rejects(
    activePatient.command({
      dayId: activePatient.dayId,
      patientId: activePatient.patientId,
      commandId: "create-active-1",
      motif: TicketMotif.Consultation
    }),
    ActivePatientTicketExistsError
  );
});

test("rejects reusing a create command ID with a different motif", async () => {
  const fake = makeDependencies();
  const input = {
    dayId: fake.dayId,
    patientId: fake.patientId,
    commandId: "create-reuse-1",
    motif: TicketMotif.Consultation
  };
  await fake.command(input);

  await assert.rejects(
    fake.command({ ...input, motif: TicketMotif.Urgence }),
    CommandIdConflictError
  );
  assert.equal(fake.sequence, 1);
  assert.equal(fake.tickets.length, 1);
});
