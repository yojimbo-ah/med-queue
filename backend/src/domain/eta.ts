import { ConsultationTicketStatus as TicketStatus } from "@med-queue/common";

export interface EtaTicket {
  id: string;
  status: TicketStatus;
  priorityRank: number;
  seq: number;
  durationMin: number;
}

export interface CurrentConsultation {
  startedAt: Date;
  durationMin: number;
}

export interface CalledTicket {
  durationMin: number;
}

export interface TicketEta {
  ticketId: string;
  eta: Date;
}

function durationInMilliseconds(durationMin: number): number {
  if (!Number.isFinite(durationMin) || durationMin < 0) {
    throw new RangeError("Ticket duration must be a non-negative finite number");
  }

  return durationMin * 60_000;
}

function validTime(date: Date, label: string): number {
  const time = date.getTime();
  if (!Number.isFinite(time)) {
    throw new RangeError(`${label} must be a valid date`);
  }

  return time;
}

export function calculateTicketEtas(input: {
  now: Date;
  currentConsultation?: CurrentConsultation;
  calledTicket?: CalledTicket;
  tickets: readonly EtaTicket[];
}): TicketEta[] {
  let cursor = validTime(input.now, "now");

  if (input.currentConsultation) {
    const consultationEnd =
      validTime(input.currentConsultation.startedAt, "startedAt") +
      durationInMilliseconds(input.currentConsultation.durationMin);
    cursor = Math.max(cursor, consultationEnd);
  }

  if (input.calledTicket) {
    cursor += durationInMilliseconds(input.calledTicket.durationMin);
  }

  return input.tickets
    .filter((ticket) => ticket.status === TicketStatus.Waiting)
    .slice()
    .sort(
      (left, right) =>
        left.priorityRank - right.priorityRank || left.seq - right.seq
    )
    .map((ticket) => {
      const result = { ticketId: ticket.id, eta: new Date(cursor) };
      cursor += durationInMilliseconds(ticket.durationMin);
      return result;
    });
}
