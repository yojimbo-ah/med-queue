import assert from "node:assert/strict";
import test from "node:test";
import mongoose from "mongoose";
import {
  Clinic,
  ClinicRequest,
  CommandReceipt,
  ConsultationDay,
  Doctor,
  Specialty,
  Ticket,
  TicketTransition,
  User
} from "./index";
import {
  ConsultationDayStatus,
  ClinicRequestStatus,
  ConsultationTicketStatus,
  TicketMotif,
  TicketPriority,
  UserRole
} from "@med-queue/common";

test("model build methods create documents with the declared types", () => {
  const clinic = Clinic.build({
    name: "North Clinic",
    address: "1 Main Street",
    timezone: "Europe/Paris",
    settings: {
      defaultAbsenceTimeoutSec: 120,
      notificationLeadTimeMin: 15,
      notificationPositionThreshold: 2
    }
  });
  const specialty = Specialty.build({
    code: "CARD",
    name: "Cardiology",
    avgDurationMin: 20
  });
  const doctor = Doctor.build({
    firstName: "Ada",
    lastName: "Lovelace",
    email: "ada@example.com",
    password: "password",
    phoneNumber: "123456789",
    clinicId: new mongoose.Types.ObjectId(),
    specialtyId: new mongoose.Types.ObjectId(),
    role: UserRole.Doctor
  });
  const day = ConsultationDay.build({
    clinicId: new mongoose.Types.ObjectId(),
    doctorId: doctor._id,
    date: "2026-12-16"
  });
  const ticket = Ticket.build({
    dayId: day._id,
    patientId: new mongoose.Types.ObjectId(),
    seq: 1,
    motif: TicketMotif.Consultation,
    priority: TicketPriority.Normal,
    priorityRank: 1,
    durationMin: 20
  });
  const transition = TicketTransition.build({
    ticketId: ticket._id,
    from: ConsultationTicketStatus.Waiting,
    to: ConsultationTicketStatus.Called
  });
  const receipt = CommandReceipt.build({
    consultationDayId: day._id,
    commandId: "command-call-1",
    commandType: "ticket-transition",
    requestHash: "a".repeat(64),
    result: { dayId: day._id.toString(), status: ConsultationTicketStatus.Called }
  });

  assert.equal(clinic.name, "North Clinic");
  assert.equal(specialty.code, "CARD");
  assert.equal(doctor.role, UserRole.Doctor);
  assert.equal(day.status, ConsultationDayStatus.Open);
  assert.equal(ticket.status, ConsultationTicketStatus.Waiting);
  assert.match(ticket.qrToken, /^[a-f0-9]{32}$/);
  assert.equal(transition.from, ConsultationTicketStatus.Waiting);
  assert.equal(receipt.commandId, "command-call-1");
});

test("Doctor extends User in the same Mongo collection", () => {
  assert.equal(Doctor.collection.name, User.collection.name);
  assert.equal(Doctor.schema.get("discriminatorKey"), "role");
  assert.ok(Doctor.schema.path("specialtyId"));
  assert.ok(Doctor.schema.path("clinicId"));
});

test("clinic requests build as pending requests and clinics can link them uniquely", () => {
  const clinicRequest = ClinicRequest.build({
    name: "North Clinic",
    address: "1 Main Street",
    timezone: "Europe/Paris",
    settings: {
      defaultAbsenceTimeoutSec: 120,
      notificationLeadTimeMin: 15,
      notificationPositionThreshold: 2
    },
    requestedBy: new mongoose.Types.ObjectId()
  });
  const provisioningIndex = Clinic.schema.indexes().find(
    ([keys]) => Object.prototype.hasOwnProperty.call(keys, "provisioningRequestId")
  );

  assert.equal(clinicRequest.status, ClinicRequestStatus.Pending);
  assert.ok(provisioningIndex);
  assert.equal(provisioningIndex[1].unique, true);
  assert.equal(provisioningIndex[1].sparse, true);
});

test("Ticket declares the required waiting-line and active-patient indexes", () => {
  const indexes = Ticket.schema.indexes();

  assert.ok(
    indexes.some(([keys]) =>
      JSON.stringify(keys) ===
      JSON.stringify({ dayId: 1, status: 1, priorityRank: 1, seq: 1 })
    )
  );
  assert.ok(
    indexes.some(
      ([keys, options]) =>
        JSON.stringify(keys) === JSON.stringify({ dayId: 1, seq: 1 }) &&
        options.unique === true
    )
  );
  assert.ok(
    indexes.some(
      ([keys, options]) =>
        JSON.stringify(keys) === JSON.stringify({ dayId: 1, patientId: 1 }) &&
        options.unique === true &&
        JSON.stringify(options.partialFilterExpression) ===
          JSON.stringify({ activePatient: true })
    )
  );
});

test("CommandReceipt enforces one receipt per consultation day and command ID", () => {
  const index = CommandReceipt.schema.indexes().find(
    ([keys]) =>
      JSON.stringify(keys) ===
      JSON.stringify({ consultationDayId: 1, commandId: 1 })
  );

  assert.ok(index);
  assert.equal(index[1].unique, true);
});
