import mongoose from "mongoose";

const bookingSchema = new mongoose.Schema(
  {
    bookingId: { type: String, required: true, unique: true, trim: true },
    bookingRef: { type: String, required: true, unique: true, trim: true },
    tripId: { type: String, required: true, index: true, trim: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    studentId: { type: String, required: true, trim: true },
    studentName: { type: String, required: true, trim: true },
    department: { type: String, required: true, trim: true },
    seatNumber: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ["CONFIRMED", "BOARDED", "NO_SHOW"],
      default: "CONFIRMED",
      index: true,
    },
    boardedAt: { type: Date, default: null },
    checkedInBy: { type: String, default: null },
    checkInMethod: {
      type: String,
      enum: ["QR_SCAN", "MANUAL", "OFFLINE_SYNC", null],
      default: null,
    },
  },
  { timestamps: true }
);

export const Booking = mongoose.model("Booking", bookingSchema);
