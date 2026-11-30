import mongoose from 'mongoose';
import {
  ALLOWED_ROLES,
  OFFICIAL_BOARDING_POINTS,
  SEAT_PREFERENCES,
} from '../config/constants.js';

const profileSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true },
    department: { type: String, default: 'General', trim: true },
    phone: { type: String, required: true, trim: true },
    defaultBoardingPoint: {
      type: String,
      enum: OFFICIAL_BOARDING_POINTS,
      default: 'Campus Gate',
    },
    preferredSeatType: {
      type: String,
      enum: SEAT_PREFERENCES,
      default: 'Any',
    },
    emergencyContact: { type: String, default: '', trim: true },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    couTrackerId: { type: String, unique: true, sparse: true, trim: true },
    studentId: { type: String, required: true, unique: true, trim: true },
    username: { type: String, required: true, unique: true, lowercase: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ALLOWED_ROLES, default: 'Rider' },
    isVerified: { type: Boolean, default: false },
    isSuspended: { type: Boolean, default: false },
    hasSeenWelcomeNotice: { type: Boolean, default: false },
    tokenVersion: { type: Number, default: 1 },
    profile: { type: profileSchema, required: true },
  },
  { timestamps: true }
);

export const UserModel =
  mongoose.models.User || mongoose.model('User', userSchema);
