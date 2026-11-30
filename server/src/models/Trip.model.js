import mongoose from 'mongoose';

const tripSchema = new mongoose.Schema(
  {
    tripId: { type: String, required: true, unique: true, trim: true },
    busNumber: { type: String, required: true, trim: true },
    route: { type: String, required: true, trim: true },
    departureTime: { type: String, required: true, trim: true },
    shift: { type: String, required: true, trim: true },
  },
  { timestamps: true }
);

export const TripModel =
  mongoose.models.Trip || mongoose.model('Trip', tripSchema);
