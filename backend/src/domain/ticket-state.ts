import {
  ConsultationTicketEvent as TicketEvent,
  ConsultationTicketStatus as TicketStatus
} from "@med-queue/common";

export {
  ConsultationTicketEvent as TicketEvent,
  ConsultationTicketStatus as TicketStatus
} from "@med-queue/common";

const transitions: Record<TicketStatus, Partial<Record<TicketEvent, TicketStatus>>> = {
  [TicketStatus.Waiting]: {
    [TicketEvent.Call]: TicketStatus.Called,
    [TicketEvent.MarkAbsent]: TicketStatus.Absent
  },
  [TicketStatus.Called]: {
    [TicketEvent.Start]: TicketStatus.InConsultation,
    [TicketEvent.MarkAbsent]: TicketStatus.Absent
  },
  [TicketStatus.InConsultation]: {
    [TicketEvent.Finish]: TicketStatus.Completed
  },
  [TicketStatus.Completed]: {},
  [TicketStatus.Absent]: {}
};

export class IllegalTicketTransitionError extends Error {
  constructor(status: TicketStatus, event: TicketEvent) {
    super(`Ticket cannot transition from ${status} on ${event}`);
    this.name = "IllegalTicketTransitionError";
  }
}

export function getNextTicketStatus(
  status: TicketStatus,
  event: TicketEvent
): TicketStatus {
  const nextStatus = transitions[status]?.[event];
  if (!nextStatus) {
    throw new IllegalTicketTransitionError(status, event);
  }

  return nextStatus;
}
