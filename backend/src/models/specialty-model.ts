import mongoose, { type Document, type Model } from "mongoose";

export interface SpecialtyDurationOverrides {
  controleMin?: number;
  consultationMin?: number;
  urgenceMin?: number;
}

export interface SpecialtyAttrs {
  code: string;
  name: string;
  avgDurationMin: number;
  durationOverrides?: SpecialtyDurationOverrides;
}

export interface SpecialtyDocument extends Document {
  code: string;
  name: string;
  avgDurationMin: number;
  durationOverrides?: SpecialtyDurationOverrides;
}

interface SpecialtyModel extends Model<SpecialtyDocument> {
  build(attrs: SpecialtyAttrs): SpecialtyDocument;
}

const specialtySchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      trim: true,
      uppercase: true
    },
    name: {
      type: String,
      required: true,
      trim: true
    },
    avgDurationMin: {
      type: Number,
      required: true,
      min: 1
    },
    durationOverrides: {
      controleMin: {
        type: Number,
        min: 1
      },
      consultationMin: {
        type: Number,
        min: 1
      },
      urgenceMin: {
        type: Number,
        min: 1
      }
    }
  },
  { timestamps: true }
);

specialtySchema.index({ code: 1 }, { unique: true });

specialtySchema.statics.build = (attrs: SpecialtyAttrs) => new Specialty(attrs);

export const Specialty = mongoose.model<SpecialtyDocument, SpecialtyModel>(
  "Specialty",
  specialtySchema
);
