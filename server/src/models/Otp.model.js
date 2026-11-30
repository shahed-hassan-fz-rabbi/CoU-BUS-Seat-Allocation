import mongoose from 'mongoose';

const otpSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    otpHash: { type: String, default: '' },
    expiresAt: { type: Date, default: null },
    attempts: { type: Number, default: 0 },
    consumed: { type: Boolean, default: false },
    requestTimestamps: { type: [Number], default: [] },
    lastSentAt: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const OtpModel = mongoose.models.Otp || mongoose.model('Otp', otpSchema);
