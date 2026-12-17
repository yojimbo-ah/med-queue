import { randomBytes } from "crypto";
import mongoose, { type Document, type Model, type Types } from "mongoose";
import {
  ConsultationTicketStatus,
  TicketMotif,
  TicketPriority
} from "@med-queue/common";

export interface TicketAttrs {
  dayId: Types.ObjectId;
  patientId: Types.ObjectId;
  seq: number;
  motif: TicketMotif;
  priority: TicketPriority;
  priorityRank: number;
  durationMin: number;
  status?: ConsultationTicketStatus;
  qrToken?: string;
  arrived?: boolean;
  activePatient?: boolean;
  calledAt?: Date;
  startedAt?: Date;
  endedAt?: Date;
  eta?: Date;
  notifiedAtPosition?: number;
  notifiedAtEta?: Date;
}

export interface TicketDocument extends Document {
  dayId: Types.ObjectId;
  patientId: Types.ObjectId;
  seq: number;
  motif: TicketMotif;
  priority: TicketPriority;
  priorityRank: number;
  durationMin: number;
  status: ConsultationTicketStatus;
  qrToken: string;
  arrived: boolean;
  activePatient: boolean;
  calledAt?: Date;
  startedAt?: Date;
  endedAt?: Date;
  eta?: Date;
  notifiedAtPosition?: number;
  notifiedAtEta?: Date;
  createdAt: Date;
}

interface TicketModel extends Model<TicketDocument> {
  build(attrs: TicketAttrs): TicketDocument;
}

const ticketSchema = new mongoose.Schema(
  {
    dayId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ConsultationDay",
      required: true
    },
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    seq: {
      type: Number,
      required: true,
      min: 1
    },
    motif: {
      type: String,
      enum: Object.values(TicketMotif),
      required: true
    },
    priority: {
      type: String,
      enum: Object.values(TicketPriority),
      required: true
    },
    priorityRank: {
      type: Number,
      enum: [0, 1],
      required: true
    },
    durationMin: {
      type: Number,
      required: true,
      min: 1
    },
    status: {
      type: String,
      enum: Object.values(ConsultationTicketStatus),
      default: ConsultationTicketStatus.Waiting,
      required: true
    },
    qrToken: {
      type: String,
      unique: true,
      required: true,
      default: () => randomBytes(16).toString("hex"),
      select: false
    },
    arrived: {
      type: Boolean,
      default: false,
      required: true
    },
    activePatient: {
      type: Boolean,
      default: true,
      required: true,
      select: false
    },
    calledAt: Date,
    startedAt: Date,
    endedAt: Date,
    eta: Date,
    notifiedAtPosition: Number,
    notifiedAtEta: Date
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

ticketSchema.index({ dayId: 1, status: 1, priorityRank: 1, seq: 1 });
ticketSchema.index({ dayId: 1, seq: 1 }, { unique: true });
ticketSchema.index(
  { dayId: 1, patientId: 1 },
  { unique: true, partialFilterExpression: { activePatient: true } }
);

ticketSchema.pre("validate", function () {
  const isUrgent = this.motif === TicketMotif.Urgence;
  const expectedPriority = isUrgent ? TicketPriority.Urgence : TicketPriority.Normal;
  const expectedRank = isUrgent ? 0 : 1;

  if (this.priority !== expectedPriority) {
    this.invalidate("priority", "Priority must match the ticket motif");
  }

  if (this.priorityRank !== expectedRank) {
    this.invalidate("priorityRank", "Priority rank must match the ticket motif");
  }
});

ticketSchema.statics.build = (attrs: TicketAttrs) => new Ticket(attrs);

export const Ticket = mongoose.model<TicketDocument, TicketModel>(
  "Ticket",
  ticketSchema
);
