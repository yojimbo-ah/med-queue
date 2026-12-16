import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateTicketEtas,
  type EtaTicket
} from "./eta";
import {
  getNextTicketStatus,
  IllegalTicketTransitionError,
  TicketEvent,
  TicketStatus
} from "./ticket-state";

const now = new Date("2026-01-01T10:00:00.000Z");

function waitingTicket(
  id: string,
  seq: number,
  durationMin = 10,
  priorityRank = 1,
  status = TicketStatus.Waiting
): EtaTicket {
  return { id, seq, durationMin, priorityRank, status };
}

test("allows every transition in the state machine", () => {
  const legalTransitions = [
    [TicketStatus.Waiting, TicketEvent.Call, TicketStatus.Called],
    [TicketStatus.Waiting, TicketEvent.MarkAbsent, TicketStatus.Absent],
    [TicketStatus.Called, TicketEvent.Start, TicketStatus.InConsultation],
    [TicketStatus.Called, TicketEvent.MarkAbsent, TicketStatus.Absent],
    [TicketStatus.InConsultation, TicketEvent.Finish, TicketStatus.Completed]
  ] as const;

  for (const [status, event, expected] of legalTransitions) {
    assert.equal(getNextTicketStatus(status, event), expected);
  }
});

test("rejects every transition not in the state machine", () => {
  const statuses = Object.values(TicketStatus);
  const events = Object.values(TicketEvent);
  const legal = new Set([
    `${TicketStatus.Waiting}:${TicketEvent.Call}`,
    `${TicketStatus.Waiting}:${TicketEvent.MarkAbsent}`,
    `${TicketStatus.Called}:${TicketEvent.Start}`,
    `${TicketStatus.Called}:${TicketEvent.MarkAbsent}`,
    `${TicketStatus.InConsultation}:${TicketEvent.Finish}`
  ]);

  for (const status of statuses) {
    for (const event of events) {
      if (!legal.has(`${status}:${event}`)) {
        assert.throws(
          () => getNextTicketStatus(status, event),
          IllegalTicketTransitionError
        );
      }
    }
  }
});

test("returns no ETAs for an empty queue", () => {
  assert.deepEqual(calculateTicketEtas({ now, tickets: [] }), []);
});

test("uses now when a consultation has overrun its expected end", () => {
  const etas = calculateTicketEtas({
    now,
    currentConsultation: {
      startedAt: new Date("2026-01-01T09:00:00.000Z"),
      durationMin: 30
    },
    tickets: [waitingTicket("next", 1)]
  });

  assert.deepEqual(etas, [{ ticketId: "next", eta: now }]);
});

test("does not include absent tickets in the waiting line or duration sum", () => {
  const etas = calculateTicketEtas({
    now,
    tickets: [
      waitingTicket("first", 1),
      waitingTicket("absent", 2, 60, 1, TicketStatus.Absent),
      waitingTicket("last", 3)
    ]
  });

  assert.deepEqual(
    etas.map(({ ticketId, eta }) => [ticketId, eta.toISOString()]),
    [
      ["first", "2026-01-01T10:00:00.000Z"],
      ["last", "2026-01-01T10:10:00.000Z"]
    ]
  );
});

test("places an emergency ahead of waiting tickets by rank then sequence", () => {
  const etas = calculateTicketEtas({
    now,
    tickets: [
      waitingTicket("normal", 1, 10, 1),
      waitingTicket("emergency-later", 4, 10, 0),
      waitingTicket("emergency-earlier", 3, 10, 0)
    ]
  });

  assert.deepEqual(
    etas.map(({ ticketId }) => ticketId),
    ["emergency-earlier", "emergency-later", "normal"]
  );
});

test("includes the called-but-not-started ticket before waiting tickets", () => {
  const etas = calculateTicketEtas({
    now,
    calledTicket: { durationMin: 20 },
    tickets: [waitingTicket("waiting", 1)]
  });

  assert.equal(etas[0].eta.toISOString(), "2026-01-01T10:20:00.000Z");
});

test("adds a current consultation overrun and the called ticket before waiting", () => {
  const etas = calculateTicketEtas({
    now,
    currentConsultation: {
      startedAt: new Date("2026-01-01T09:50:00.000Z"),
      durationMin: 30
    },
    calledTicket: { durationMin: 20 },
    tickets: [waitingTicket("waiting", 1)]
  });

  assert.equal(etas[0].eta.toISOString(), "2026-01-01T10:40:00.000Z");
});

test("does not mutate the provided ticket order", () => {
  const tickets = [
    waitingTicket("normal", 1, 10, 1),
    waitingTicket("emergency", 2, 10, 0)
  ];

  calculateTicketEtas({ now, tickets });

  assert.deepEqual(
    tickets.map(({ id }) => id),
    ["normal", "emergency"]
  );
});
