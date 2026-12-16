import mongoose, { type Document, type Model } from "mongoose";

export interface ClinicSettingsAttrs {
  defaultAbsenceTimeoutSec: number;
  notificationLeadTimeMin: number;
  notificationPositionThreshold: number;
  defaultDailyCapacity?: number;
}

export interface ClinicAttrs {
  name: string;
  address: string;
  timezone: string;
  settings: ClinicSettingsAttrs;
  provisioningRequestId?: string;
}

export interface ClinicDocument extends Document {
  name: string;
  address: string;
  timezone: string;
  settings: ClinicSettingsAttrs;
  provisioningRequestId?: string;
}
// this is setted up such that each clinic has it own standards for wait time and 
// stuff like that 

// same thing for the capacity daily ( when it reaches it max you cant
// held a reservation until next day not counting emergencies )

interface ClinicModel extends Model<ClinicDocument> {
  build(attrs: ClinicAttrs): ClinicDocument;
}

const clinicSchema = new mongoose.Schema(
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
    provisioningRequestId: {
      type: String,
      unique: true,
      sparse: true,
      select: false
    }
  },
  { timestamps: true }
);

clinicSchema.statics.build = (attrs: ClinicAttrs) => new Clinic(attrs);

export const Clinic = mongoose.model<ClinicDocument, ClinicModel>(
  "Clinic",
  clinicSchema
);
