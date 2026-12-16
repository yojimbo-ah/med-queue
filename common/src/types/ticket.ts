export enum TicketStatus {
  Waiting = "waiting",
  Called = "called",
  InProgress = "in_progress",
  Completed = "completed",
  NoShow = "no_show",
  Cancelled = "cancelled"
}

export enum ConsultationTicketStatus {
  Waiting = "EN_ATTENTE",
  Called = "APPELE",
  InConsultation = "EN_CONSULTATION",
  Completed = "TERMINE",
  Absent = "ABSENT"
}

export enum ConsultationTicketEvent {
  Call = "CALL",
  Start = "START",
  Finish = "FINISH",
  MarkAbsent = "MARK_ABSENT"
}

export enum ConsultationDayStatus {
  Open = "OPEN",
  Closed = "CLOSED"
}

export enum ClinicRequestStatus {
  Pending = "PENDING",
  Provisioning = "PROVISIONING",
  Approved = "APPROVED",
  Rejected = "REJECTED"
}

export enum TicketMotif {
  Controle = "CONTROLE",
  Consultation = "CONSULTATION",
  Urgence = "URGENCE"
}

export enum TicketPriority {
  Normal = "NORMAL",
  Urgence = "URGENCE"
}

export enum UserRole {
  Patient = "patient",
  User = "user",
  Secretary = "secretary",
  Doctor = "doctor",
  Admin = "admin"
}
