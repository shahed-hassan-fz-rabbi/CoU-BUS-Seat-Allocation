import mongoose from 'mongoose';

const bookingSchema = new mongoose.Schema(
  {
    bookingId: { type: String, required: true, unique: true, trim: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tripId: { type: String, required: true, trim: true },
    busName: { type: String, required: true, trim: true },
    route: { type: String, required: true, trim: true },
    boardingPoint: { type: String, required: true, trim: true },
    seatNumber: { type: String, required: true, trim: true },
    seatType: { type: String, required: true, trim: true },
    travelDate: { type: String, required: true, trim: true },
    departureTime: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ['Confirmed', 'Completed', 'Cancelled'],
      default: 'Confirmed',
    },
    boarded: { type: Boolean, default: false },
    isCurrent: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const BookingModel =
  mongoose.models.Booking || mongoose.model('Booking', bookingSchema);
