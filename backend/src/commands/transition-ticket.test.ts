import assert from "node:assert/strict";
import test from "node:test";
import { Types } from "mongoose";
import { CommandIdConflictError } from "./serialized-command";
import { TicketEvent, TicketStatus } from "../domain/ticket-state";
import {
  ConcurrentTicketTransitionError,
  createTransitionTicket,
  getTicketTransitionFields,
  type TransitionTicketDependencies
} from "./transition-ticket";

const DAY_ID = new Types.ObjectId().toString();

function makeDependencies(
  modifiedCount = 1
): TransitionTicketDependencies & {
  audits: Array<{ from: TicketStatus; to: TicketStatus }>;
  updates: Array<{ expectedStatus: TicketStatus; nextStatus: TicketStatus }>;
  receipts: Map<
    string,
    { commandType: string; requestHash: string; result: unknown }
  >;
} {
  let status = TicketStatus.Waiting;
  const audits: Array<{ from: TicketStatus; to: TicketStatus }> = [];
  const updates: Array<{
    expectedStatus: TicketStatus;
    nextStatus: TicketStatus;
  }> = [];
  const receipts = new Map<
    string,
    { commandType: string; requestHash: string; result: unknown }
  >();

  return {
    audits,
    updates,
    receipts,
    async runWithDayLock(dayId, operation) {
      assert.equal(dayId, DAY_ID);
      return operation(new AbortController().signal);
    },
    async findTicket() {
      return { dayId: DAY_ID, status };
    },
    async runInTransaction(operation) {
      return operation({
        async findTicket() {
          return { dayId: DAY_ID, status };
        },
        async findReceipt(dayId, commandId) {
          return receipts.get(`${dayId}:${commandId}`) ?? null;
        },
        async updateTicket(update) {
          updates.push(update);
          if (modifiedCount === 1) {
            status = update.nextStatus;
          }
          return { modifiedCount };
        },
        async writeAudit(record) {
          audits.push({ from: record.from, to: record.to });
        },
        async writeReceipt(receipt) {
          receipts.set(`${receipt.consultationDayId}:${receipt.commandId}`, {
            commandType: receipt.commandType,
            requestHash: receipt.requestHash,
            result: receipt.result
          });
        }
      });
    }
  };
}

test("transitions under the day lock and writes a matching audit entry", async () => {
  const dependencies = makeDependencies();
  const transition = createTransitionTicket(dependencies);
  const ticketId = new Types.ObjectId().toString();
  const at = new Date("2026-12-17T12:00:00.000Z");

  const result = await transition({
    ticketId,
    commandId: "command-call-1",
    event: TicketEvent.Call,
    at
  });

  assert.equal(result.status, TicketStatus.Called);
  assert.deepEqual(dependencies.updates, [
    {
      ticketId,
      expectedStatus: TicketStatus.Waiting,
      nextStatus: TicketStatus.Called,
      at
    }
  ]);
  assert.deepEqual(dependencies.audits, [
    { from: TicketStatus.Waiting, to: TicketStatus.Called }
  ]);
});

test("rejects a conditional update that did not modify exactly one ticket", async () => {
  const dependencies = makeDependencies(0);
  const transition = createTransitionTicket(dependencies);

  await assert.rejects(
    transition({
      ticketId: new Types.ObjectId().toString(),
      commandId: "command-call-2",
      event: TicketEvent.Call
    }),
    ConcurrentTicketTransitionError
  );
  assert.deepEqual(dependencies.audits, []);
});

test("replays a command receipt without applying the transition twice", async () => {
  const dependencies = makeDependencies();
  const transition = createTransitionTicket(dependencies);
  const input = {
    ticketId: new Types.ObjectId().toString(),
    commandId: "command-call-3",
    event: TicketEvent.Call
  };

  const firstResult = await transition(input);
  const retryResult = await transition(input);

  assert.deepEqual(retryResult, firstResult);
  assert.equal(dependencies.updates.length, 1);
  assert.equal(dependencies.audits.length, 1);
  assert.equal(dependencies.receipts.size, 1);
});

test("rejects reusing a command ID for a different request", async () => {
  const dependencies = makeDependencies();
  const transition = createTransitionTicket(dependencies);
  const ticketId = new Types.ObjectId().toString();

  await transition({
    ticketId,
    commandId: "command-call-4",
    event: TicketEvent.Call
  });

  await assert.rejects(
    transition({
      ticketId,
      commandId: "command-call-4",
      event: TicketEvent.MarkAbsent
    }),
    CommandIdConflictError
  );
  assert.equal(dependencies.updates.length, 1);
  assert.equal(dependencies.audits.length, 1);
});

test("requires a non-empty bounded command ID", async () => {
  const transition = createTransitionTicket(makeDependencies());

  await assert.rejects(
    transition({
      ticketId: new Types.ObjectId().toString(),
      commandId: " ",
      event: TicketEvent.Call
    }),
    TypeError
  );
});

test("releases the active-patient constraint for terminal ticket statuses", () => {
  const at = new Date("2026-12-17T12:00:00.000Z");

  assert.deepEqual(getTicketTransitionFields(TicketStatus.Completed, at), {
    status: TicketStatus.Completed,
    endedAt: at,
    activePatient: false
  });
  assert.deepEqual(getTicketTransitionFields(TicketStatus.Absent, at), {
    status: TicketStatus.Absent,
    activePatient: false
  });
});
