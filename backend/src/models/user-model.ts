import mongoose, { type Document, type Model, type Types } from "mongoose";
import { UserRole } from "@med-queue/common";
import { Password } from "../services/password";

export interface UserAttrs {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  phoneNumber: string;
  clinicId?: Types.ObjectId;
  role?: UserRole;
}

export interface UserDocument extends Document {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  phoneNumber: string;
  clinicId?: Types.ObjectId;
  role: UserRole;
  refreshTokenIds: Map<string, boolean>;
}

export interface UserModel extends Model<UserDocument> {
  build(attrs: UserAttrs): UserDocument;
}

export interface DoctorAttrs extends UserAttrs {
  clinicId: Types.ObjectId;
  role: UserRole.Doctor;
  specialtyId: Types.ObjectId;
}

export interface DoctorDocument extends UserDocument {
  clinicId: Types.ObjectId;
  specialtyId: Types.ObjectId;
}

interface DoctorModel extends Model<DoctorDocument> {
  build(attrs: DoctorAttrs): DoctorDocument;
}

const userSchema = new mongoose.Schema(
  {
    firstName: {
      type: String,
      required: true,
      trim: true
    },
    lastName: {
      type: String,
      required: true,
      trim: true
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },
    password: {
      type: String,
      required: true,
      minlength: 8,
      select: false
    },
    phoneNumber: {
      type: String,
      required: true,
      trim: true
    },
    clinicId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Clinic"
    },
    role: {
      type: String,
      enum: Object.values(UserRole),
      default: UserRole.Patient,
      required: true
    },
    refreshTokenIds: {
      type: Map,
      of: Boolean,
      default: () => new Map(),
      select: false
    }
  },
  {
    timestamps: true,
    discriminatorKey: "role",
    toJSON: {
      transform(_document, result) {
        return {
          id: result._id.toString(),
          firstName: result.firstName,
          lastName: result.lastName,
          email: result.email,
          phoneNumber: result.phoneNumber,
          role: result.role
        };
      }
    }
  }
);

userSchema.pre("validate", function () {
  if (
    (this.role === UserRole.Secretary || this.role === UserRole.Doctor) &&
    !this.clinicId
  ) {
    this.invalidate("clinicId", "Staff users must belong to a clinic");
  }
});

userSchema.pre("save", async function () {
  // runs before we save the password into the db 
  // one way hash
  if (this.isModified("password")) {
    this.password = await Password.toHash(this.password);
  }
});

userSchema.statics.build = (attrs: UserAttrs) => new User(attrs);

const User = mongoose.model<UserDocument, UserModel>("User", userSchema);

const doctorSchema = new mongoose.Schema({
  specialtyId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Specialty",
    required: true
  }
});

export const Doctor = User.discriminator<DoctorDocument, DoctorModel>(
  "Doctor",
  doctorSchema,
  UserRole.Doctor
);

Doctor.build = (attrs: DoctorAttrs) => new Doctor(attrs);

export default User;
