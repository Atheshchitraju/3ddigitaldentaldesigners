import mongoose from "mongoose";

const pushTokenSchema = new mongoose.Schema(
  {
    userId: {
      type: String,
      required: true,
      index: true,
    },
    role: {
      type: String,
      enum: ["customer", "admin", "agent"],
      required: true,
      index: true,
    },
    token: {
      type: String,
      required: true,
    },
    platform: {
      type: String,
      default: "unknown",
    },
  },
  {
    timestamps: true,
  },
);

pushTokenSchema.index({ role: 1, userId: 1, token: 1 }, { unique: true });

export default mongoose.model("PushToken", pushTokenSchema);
