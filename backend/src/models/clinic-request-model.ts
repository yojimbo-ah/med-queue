import mongoose, { type Document, type Model, type Types } from "mongoose";
import {
  ClinicRequestStatus
} from "@med-queue/common";
import type { ClinicSettingsAttrs } from "./clinic-model";

export interface ClinicRequestAttrs {
  name: string;
  address: string;
  timezone: string;
  settings: ClinicSettingsAttrs;
  requestedBy: Types.ObjectId;
  status?: ClinicRequestStatus;
  reviewedByUserId?: Types.ObjectId;
  reviewedAt?: Date;
  reviewReason?: string;
  clinicId?: Types.ObjectId;
}

export interface ClinicRequestDocument extends Document {
  name: string;
  address: string;
  timezone: string;
  settings: ClinicSettingsAttrs;
  requestedBy: Types.ObjectId;
  status: ClinicRequestStatus;
  reviewedByUserId?: Types.ObjectId;
  reviewedAt?: Date;
  reviewReason?: string;
  clinicId?: Types.ObjectId;
  createdAt: Date;
}

interface ClinicRequestModel extends Model<ClinicRequestDocument> {
  build(attrs: ClinicRequestAttrs): ClinicRequestDocument;
}

const clinicRequestSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },
    address: {
      type: String,
      required: true,
      trim: true
    },
    timezone: {
      type: String,
      required: true,
      trim: true
    },
    settings: {
      defaultAbsenceTimeoutSec: {
        type: Number,
        required: true,
        min: 0
      },
      notificationLeadTimeMin: {
        type: Number,
        required: true,
        min: 0
      },
      notificationPositionThreshold: {
        type: Number,
        required: true,
        min: 1
      },
      defaultDailyCapacity: {
        type: Number,
        min: 1
      }
    },
    requestedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    status: {
      type: String,
      enum: Object.values(ClinicRequestStatus),
      default: ClinicRequestStatus.Pending,
      required: true
    },
    reviewedByUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User"
    },
    reviewedAt: Date,
    reviewReason: {
      type: String,
      trim: true,
      maxlength: 500
    },
    clinicId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Clinic"
    }
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

clinicRequestSchema.index({ status: 1, createdAt: 1 });
clinicRequestSchema.index({ requestedBy: 1, createdAt: -1 });

clinicRequestSchema.statics.build = (attrs: ClinicRequestAttrs) =>
  new ClinicRequest(attrs);

export const ClinicRequest = mongoose.model<
  ClinicRequestDocument,
  ClinicRequestModel
>("ClinicRequest", clinicRequestSchema);
