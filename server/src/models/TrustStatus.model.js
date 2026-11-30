import mongoose from 'mongoose';

const trustStatusSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    trustScore: { type: Number, default: 100 },
    maxScore: { type: Number, default: 100 },
    penaltyPoints: { type: Number, default: 0 },
    noShowCount: { type: Number, default: 0 },
    lateCancellationCount: { type: Number, default: 0 },
    standing: { type: String, default: 'Clean Record' },
    activePenaltyWarning: { type: Boolean, default: false },
    warningMessage: { type: String, default: null },
  },
  { timestamps: true }
);

export const TrustStatusModel =
  mongoose.models.TrustStatus || mongoose.model('TrustStatus', trustStatusSchema);
