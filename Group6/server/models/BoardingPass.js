import mongoose from "mongoose";

const boardingPassSchema = new mongoose.Schema(
  {
    bookingId: { type: String, required: true, unique: true, trim: true },
    tripId: { type: String, required: true, index: true, trim: true },
    seatNumber: { type: String, required: true, trim: true },
    tripDate: { type: String, required: true, trim: true }, // YYYY-MM-DD
    tokenVersion: { type: Number, default: 1 },
    issuedAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true },
    isRevoked: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const BoardingPass = mongoose.model("BoardingPass", boardingPassSchema);
