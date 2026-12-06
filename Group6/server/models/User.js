import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    studentId: { type: String, default: null, trim: true },
    department: { type: String, default: null, trim: true },
    role: {
      type: String,
      enum: ["RIDER", "CHECKER", "ADMIN"],
      required: true,
      default: "RIDER",
    },
    assignedTripIds: {
      type: [String],
      default: [],
    },
  },
  { timestamps: true }
);

export const User = mongoose.model("User", userSchema);
