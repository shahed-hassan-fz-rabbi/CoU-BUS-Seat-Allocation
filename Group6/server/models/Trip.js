import mongoose from "mongoose";

const tripSchema = new mongoose.Schema(
  {
    tripId: { type: String, required: true, unique: true, trim: true },
    busNumber: { type: String, required: true, trim: true },
    route: { type: String, required: true, trim: true },
    routeBn: { type: String, default: "", trim: true },
    direction: { type: String, required: true, trim: true },
    departureTime: { type: String, required: true, trim: true },
    tripDate: { type: String, required: true, trim: true }, // YYYY-MM-DD
    capacity: { type: Number, required: true, min: 1 },
    checkerName: { type: String, default: "Checker Staff", trim: true },
  },
  { timestamps: true }
);

export const Trip = mongoose.model("Trip", tripSchema);
