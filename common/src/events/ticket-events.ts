import { TicketStatus } from "../types/ticket";

export enum Subjects {
  TicketCreated = "ticket:created",
  TicketCalled = "ticket:called",
  TicketStatusChanged = "ticket:status-changed",
  TicketNoShowCheckDue = "ticket:no-show-check-due"
}

export interface TicketCreatedEvent {
  subject: Subjects.TicketCreated;
  data: {
    ticketId: string;
    consultationDayId: string;
    patientId: string;
    createdAt: string;
  };
}

export interface TicketCalledEvent {
  subject: Subjects.TicketCalled;
  data: {
    ticketId: string;
    consultationDayId: string;
    calledAt: string;
  };
}

export interface TicketStatusChangedEvent {
  subject: Subjects.TicketStatusChanged;
  data: {
    ticketId: string;
    status: TicketStatus;
    revision: number;
    changedAt: string;
  };
}

export interface TicketNoShowCheckPayload {
  ticketId: string;
  consultationDayId: string;
  calledAt: string;
  revision: number;
}

export interface TicketNoShowCheckDueEvent {
  subject: Subjects.TicketNoShowCheckDue;
  data: TicketNoShowCheckPayload;
}
