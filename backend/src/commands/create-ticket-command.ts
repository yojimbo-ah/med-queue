import type { ClientSession } from "mongoose";
import { ConsultationDayStatus, TicketMotif } from "@med-queue/common";
import { Clinic } from "../models/clinic-model";
import { ConsultationDay } from "../models/consultation-day-model";
import { Doctor } from "../models/user-model";
import { Specialty } from "../models/specialty-model";
import { Ticket } from "../models/ticket-model";
import { dayCommandLock } from "../infrastructure/day-command-lock";
import { runInMongoCommandTransaction } from "../infrastructure/mongo-command-transaction";
import {
  createTicketCommand,
  type CreateTicketDependencies,
  type CreateTicketTransaction
} from "./create-ticket";

async function findDay(
  dayId: string,
  session: ClientSession
) {
  const day = await ConsultationDay.findById(dayId)
    .select("clinicId doctorId status capacity")
    .session(session)
    .lean()
    .exec();
  if (!day) {
    return null;
  }

  const clinic = await Clinic.findById(day.clinicId)
    .select("settings.defaultDailyCapacity")
    .session(session)
    .lean()
    .exec();
  if (!clinic) {
    throw new Error("Consultation day references a missing clinic");
  }

  return {
    clinicId: day.clinicId.toString(),
    doctorId: day.doctorId.toString(),
    status: day.status,
    capacity: day.capacity,
    clinicDefaultDailyCapacity: clinic.settings.defaultDailyCapacity
  };
}

async function getDurationMin(
  clinicId: string,
  doctorId: string,
  motif: TicketMotif,
  session: ClientSession
): Promise<number | null> {
  const doctor = await Doctor.findById(doctorId)
    .select("clinicId specialtyId")
    .session(session)
    .lean()
    .exec();
  if (!doctor) {
    return null;
  }
  if (doctor.clinicId.toString() !== clinicId) {
    throw new Error("Consultation day doctor does not belong to its clinic");
  }

  const specialty = await Specialty.findById(doctor.specialtyId)
    .select("avgDurationMin durationOverrides")
    .session(session)
    .lean()
    .exec();
  if (!specialty) {
    return null;
  }

  switch (motif) {
    case TicketMotif.Controle:
      return specialty.durationOverrides?.controleMin ??
        specialty.avgDurationMin;
    case TicketMotif.Consultation:
      return specialty.durationOverrides?.consultationMin ??
        specialty.avgDurationMin;
    case TicketMotif.Urgence:
      return specialty.durationOverrides?.urgenceMin ??
        specialty.avgDurationMin;
  }
}

async function runInTransaction<T>(
  operation: (transaction: CreateTicketTransaction) => Promise<T>
): Promise<T> {
  return runInMongoCommandTransaction((mongoTransaction) =>
    operation({
      ...mongoTransaction,
      findDay: (dayId) => findDay(dayId, mongoTransaction.session),
      hasActivePatientTicket: async (dayId, patientId) =>
        Boolean(
          await Ticket.exists({
            dayId,
            patientId,
            activePatient: true
          })
            .session(mongoTransaction.session)
            .exec()
        ),
      getDurationMin: (clinicId, doctorId, motif) =>
        getDurationMin(
          clinicId,
          doctorId,
          motif,
          mongoTransaction.session
        ),
      countNonEmergencyTickets: (dayId) =>
        Ticket.countDocuments({
          dayId,
          motif: { $ne: TicketMotif.Urgence }
        })
          .session(mongoTransaction.session)
          .exec(),
      allocateSequence: async (dayId) => {
        const day = await ConsultationDay.findOneAndUpdate(
          { _id: dayId, status: ConsultationDayStatus.Open },
          { $inc: { seqCounter: 1 } },
          { new: true, session: mongoTransaction.session }
        )
          .select("seqCounter")
          .lean()
          .exec();
        return day?.seqCounter ?? null;
      },
      insertTicket: async (attrs) => {
        const ticket = await Ticket.build(attrs).save({
          session: mongoTransaction.session
        });
        return ticket._id.toString();
      }
    })
  );
}

const dependencies: CreateTicketDependencies = {
  runWithDayLock: (dayId, operation) =>
    dayCommandLock.run(dayId, operation),
  runInTransaction
};

export const createTicket = createTicketCommand(dependencies);
