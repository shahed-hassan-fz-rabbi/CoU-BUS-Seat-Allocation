import mongoose from "mongoose";

const checkInRecordSchema = new mongoose.Schema(
  {
    bookingId: { type: String, required: true, unique: true, trim: true },
    tripId: { type: String, required: true, index: true, trim: true },
    status: {
      type: String,
      enum: ["BOARDED", "NO_SHOW"],
      required: true,
    },
    boardedAt: { type: Date, default: null },
    checkedInBy: { type: String, required: true },
    method: {
      type: String,
      enum: ["QR_SCAN", "MANUAL", "OFFLINE_SYNC"],
      required: true,
    },
    clientScannedAt: { type: Date, default: null },
    syncedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const CheckInRecord = mongoose.model("CheckInRecord", checkInRecordSchema);
