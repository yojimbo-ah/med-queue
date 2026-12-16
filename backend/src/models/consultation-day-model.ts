import mongoose, { type Document, type Model, type Types } from "mongoose";
import { ConsultationDayStatus } from "@med-queue/common";

function isDateOnly(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const parsed = new Date(`${value}T00:00:00.000Z`);
  return (
    Number.isFinite(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

export interface ConsultationDayAttrs {
  clinicId: Types.ObjectId;
  doctorId: Types.ObjectId;
  date: string;
  status?: ConsultationDayStatus;
  seqCounter?: number;
  currentTicketId?: Types.ObjectId | null;
  capacity?: number;
  openedAt?: Date;
  closedAt?: Date;
}

export interface ConsultationDayDocument extends Document {
  clinicId: Types.ObjectId;
  doctorId: Types.ObjectId;
  date: string;
  status: ConsultationDayStatus;
  seqCounter: number;
  currentTicketId?: Types.ObjectId | null;
  capacity?: number;
  openedAt: Date;
  closedAt?: Date;
}

interface ConsultationDayModel extends Model<ConsultationDayDocument> {
  build(attrs: ConsultationDayAttrs): ConsultationDayDocument;
}

const consultationDaySchema = new mongoose.Schema(
  {
    clinicId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Clinic",
      required: true
    },
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Doctor",
      required: true
    },
    date: {
      type: String,
      required: true,
      validate: {
        validator: isDateOnly,
        message: "date must be a valid YYYY-MM-DD calendar date"
      }
    },
    status: {
      type: String,
      enum: Object.values(ConsultationDayStatus),
      default: ConsultationDayStatus.Open,
      required: true
    },
    seqCounter: {
      type: Number,
      default: 0,
      min: 0,
      required: true
    },
    currentTicketId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Ticket",
      default: null
    },
    capacity: {
      type: Number,
      min: 1
    },
    openedAt: {
      type: Date,
      default: Date.now,
      required: true
    },
    closedAt: {
      type: Date
    }
  },
  { timestamps: true }
);

consultationDaySchema.index(
  { clinicId: 1, doctorId: 1, date: 1 },
  { unique: true }
);

consultationDaySchema.statics.build = (attrs: ConsultationDayAttrs) =>
  new ConsultationDay(attrs);

export const ConsultationDay = mongoose.model<
  ConsultationDayDocument,
  ConsultationDayModel
>(
  "ConsultationDay",
  consultationDaySchema
);
