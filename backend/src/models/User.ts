import mongoose, { Document, Schema } from "mongoose";

export interface IUserPreferences {
  language: string;
  pushEnabled: boolean;
  orderUpdates: boolean;
}

export interface IUser extends Document {
  name: string;
  email: string;
  phone: string;
  password?: string;
  accountType: "Clinic" | "Dental Lab";
  organizationName?: string;
  city?: string;

  clinicAddress?: string;
  avatarUrl?: string;
  preferences?: IUserPreferences;

  googleId?: string;
  authProvider: "local" | "google";

  isEmailVerified: boolean;

  passwordResetToken?: string;
  passwordResetExpires?: Date;

  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    phone: {
      type: String,
      required: true,
      trim: true,
    },

    password: {
      type: String,
      select: false,
    },

    accountType: {
      type: String,
      enum: ["Clinic", "Dental Lab"],
      required: true,
    },

    organizationName: {
      type: String,
      trim: true,
      default: "",
    },

    city: {
      type: String,
      trim: true,
      default: "",
    },

    clinicAddress: {
      type: String,
      trim: true,
      default: "",
    },

    avatarUrl: {
      type: String,
      trim: true,
      default: "",
    },

    preferences: {
      language: {
        type: String,
        default: "en",
      },
      pushEnabled: {
        type: Boolean,
        default: true,
      },
      orderUpdates: {
        type: Boolean,
        default: true,
      },
    },

    googleId: {
      type: String,
      sparse: true,
      unique: true,
    },

    authProvider: {
      type: String,
      enum: ["local", "google"],
      default: "local",
    },

    isEmailVerified: {
      type: Boolean,
      default: false,
    },

    passwordResetToken: {
      type: String,
      select: false,
    },

    passwordResetExpires: {
      type: Date,
      select: false,
    },
  },
  {
    timestamps: true,
  },
);

export default mongoose.model<IUser>("User", userSchema);