import mongoose, { type Document, type Model, type Types } from "mongoose";

export interface CommandReceiptAttrs {
  consultationDayId: Types.ObjectId;
  commandId: string;
  commandType: string;
  requestHash: string;
  result: unknown;
}

export interface CommandReceiptDocument extends Document {
  consultationDayId: Types.ObjectId;
  commandId: string;
  commandType: string;
  requestHash: string;
  result: unknown;
  createdAt: Date;
}

interface CommandReceiptModel extends Model<CommandReceiptDocument> {
  build(attrs: CommandReceiptAttrs): CommandReceiptDocument;
}

const commandReceiptSchema = new mongoose.Schema(
  {
    consultationDayId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ConsultationDay",
      required: true
    },
    commandId: {
      type: String,
      trim: true,
      minlength: 1,
      maxlength: 128,
      required: true
    },
    commandType: {
      type: String,
      trim: true,
      minlength: 1,
      maxlength: 100,
      required: true
    },
    requestHash: {
      type: String,
      match: /^[a-f0-9]{64}$/,
      required: true
    },
    result: {
      type: mongoose.Schema.Types.Mixed,
      required: true
    }
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false }
);

commandReceiptSchema.index(
  { consultationDayId: 1, commandId: 1 },
  { unique: true }
);

commandReceiptSchema.statics.build = (attrs: CommandReceiptAttrs) =>
  new CommandReceipt(attrs);

export const CommandReceipt = mongoose.model<
  CommandReceiptDocument,
  CommandReceiptModel
>("CommandReceipt", commandReceiptSchema);
