import mongoose, { type Document, type Model, type Types } from "mongoose";
import { ConsultationTicketStatus } from "@med-queue/common";

export interface TicketTransitionAttrs {
  ticketId: Types.ObjectId;
  from: ConsultationTicketStatus;
  to: ConsultationTicketStatus;
  byUserId?: Types.ObjectId | null;
  at?: Date;
  reason?: string;
}

export interface TicketTransitionDocument extends Document {
  ticketId: Types.ObjectId;
  from: ConsultationTicketStatus;
  to: ConsultationTicketStatus;
  byUserId?: Types.ObjectId | null;
  at: Date;
  reason?: string;
}

interface TicketTransitionModel extends Model<TicketTransitionDocument> {
  build(attrs: TicketTransitionAttrs): TicketTransitionDocument;
}

const ticketTransitionSchema = new mongoose.Schema(
  {
    ticketId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Ticket",
      required: true
    },
    from: {
      type: String,
      enum: Object.values(ConsultationTicketStatus),
      required: true
    },
    to: {
      type: String,
      enum: Object.values(ConsultationTicketStatus),
      required: true
    },
    byUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },
    at: {
      type: Date,
      default: Date.now,
      required: true
    },
    reason: {
      type: String,
      trim: true,
      maxlength: 500
    }
  },
  { versionKey: false }
);

ticketTransitionSchema.index({ ticketId: 1, at: 1 });

ticketTransitionSchema.statics.build = (attrs: TicketTransitionAttrs) =>
  new TicketTransition(attrs);

export const TicketTransition = mongoose.model<
  TicketTransitionDocument,
  TicketTransitionModel
>(
  "TicketTransition",
  ticketTransitionSchema
);
