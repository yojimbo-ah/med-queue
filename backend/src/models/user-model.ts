import mongoose, { type Document, type Model } from "mongoose";
import { UserRole } from "@med-queue/common";
import { Password } from "../services/password";

export interface UserAttrs {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  phoneNumber: string;
  role?: UserRole;
}

interface UserDocument extends Document {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  phoneNumber: string;
  role: UserRole;
  refreshTokenIds: Map<string, boolean>;
}

interface UserModel extends Model<UserDocument> {
  build(attrs: UserAttrs): UserDocument;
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

userSchema.pre("save", async function () {
  // runs before we save the password into the db 
  // one way hash
  if (this.isModified("password")) {
    this.password = await Password.toHash(this.password);
  }
});

userSchema.statics.build = (attrs: UserAttrs) => new User(attrs);

const User = mongoose.model<UserDocument, UserModel>("User", userSchema);

export default User;
