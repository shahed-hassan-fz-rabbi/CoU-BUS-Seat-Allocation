import mongoose from 'mongoose';
import { AuditLogModel } from '../models/AuditLog.model.js';
import { BookingModel } from '../models/Booking.model.js';
import { CheckerAssignmentModel } from '../models/CheckerAssignment.model.js';
import { OtpModel } from '../models/Otp.model.js';
import { TripModel } from '../models/Trip.model.js';
import { TrustStatusModel } from '../models/TrustStatus.model.js';
import { UserModel } from '../models/User.model.js';

const DEFAULT_TRIPS = [
  {
    tripId: 'TRP-MORN-01',
    busNumber: 'Bus-02 (Padma)',
    route: 'Kandirpar -> CoU Campus',
    departureTime: '08:00 AM',
    shift: 'Morning',
  },
  {
    tripId: 'TRP-MORN-02',
    busNumber: 'Bus-01 (Gomti)',
    route: 'Tomsom Bridge -> CoU Campus',
    departureTime: '08:30 AM',
    shift: 'Morning',
  },
  {
    tripId: 'TRP-AFT-03',
    busNumber: 'Bus-04 (Meghna)',
    route: 'CoU Campus -> Kandirpar',
    departureTime: '03:30 PM',
    shift: 'Afternoon',
  },
];

/**
 * MongoDB-backed repository shared across all 5 Member modules.
 */
export function createMongoStore() {
  return {
    async ensureDefaultTrips() {
      const count = await TripModel.countDocuments();
      if (count === 0) {
        await TripModel.insertMany(DEFAULT_TRIPS);
      }
    },

    async findUserById(id) {
      if (!id || !mongoose.Types.ObjectId.isValid(id)) return null;
      return UserModel.findById(id);
    },

    async findUserByIdentifier(identifier) {
      const norm = String(identifier || '').trim();
      if (!norm) return null;
      const lower = norm.toLowerCase();
      return UserModel.findOne({
        $or: [
          { email: lower },
          { username: lower },
          { studentId: norm },
        ],
      });
    },

    async findConflictUser({ email, username, studentId }) {
      return UserModel.findOne({
        $or: [
          { email: String(email).toLowerCase() },
          { username: String(username).toLowerCase() },
          { studentId: String(studentId).trim() },
        ],
      });
    },

    async createUser(userData) {
      const user = await UserModel.create(userData);
      await TrustStatusModel.create({
        userId: user._id,
        trustScore: 100,
        maxScore: 100,
        penaltyPoints: 0,
        noShowCount: 0,
        lateCancellationCount: 0,
        standing: 'Clean Record',
        activePenaltyWarning: false,
      });
      return user;
    },

    async listUsers({ search = '', role = '', page = 1, limit = 50 } = {}) {
      const query = {};
      if (role && role !== 'All') {
        query.role = role;
      }
      if (search && String(search).trim()) {
        const regex = new RegExp(String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
        query.$or = [
          { 'profile.fullName': regex },
          { email: regex },
          { username: regex },
          { studentId: regex },
        ];
      }

      const pageNum = Math.max(1, Number(page) || 1);
      const limitNum = Math.min(100, Math.max(1, Number(limit) || 50));
      const skip = (pageNum - 1) * limitNum;

      const [users, total] = await Promise.all([
        UserModel.find(query).sort({ createdAt: -1 }).skip(skip).limit(limitNum),
        UserModel.countDocuments(query),
      ]);

      return { users, total, page: pageNum, limit: limitNum };
    },

    async saveUser(userDoc) {
      return userDoc.save();
    },

    async findOtpRecord(email) {
      return OtpModel.findOne({ email: String(email).toLowerCase().trim() });
    },

    async upsertOtpRecord(email, update) {
      return OtpModel.findOneAndUpdate(
        { email: String(email).toLowerCase().trim() },
        { $set: update },
        { upsert: true, new: true }
      );
    },

    async deleteOtpRecord(email) {
      return OtpModel.deleteOne({ email: String(email).toLowerCase().trim() });
    },

    async getBookingsForUser(userId) {
      return BookingModel.find({ userId }).sort({ createdAt: -1 }).lean();
    },

    async createBooking(bookingData) {
      return BookingModel.create(bookingData);
    },

    async findBookingById(bookingId) {
      return BookingModel.findOne({ bookingId: String(bookingId).trim() });
    },

    async getTrustStatusForUser(userId) {
      const doc = await TrustStatusModel.findOne({ userId }).lean();
      if (doc) return doc;
      return {
        userId,
        trustScore: 100,
        maxScore: 100,
        penaltyPoints: 0,
        noShowCount: 0,
        lateCancellationCount: 0,
        standing: 'Clean Record',
        activePenaltyWarning: false,
        warningMessage: null,
        updatedAt: new Date().toISOString(),
      };
    },

    async listTrips() {
      return TripModel.find({}).sort({ tripId: 1 }).lean();
    },

    async findTripById(tripId) {
      return TripModel.findOne({ tripId: String(tripId).trim() }).lean();
    },

    async listAssignments({ checkerId = '' } = {}) {
      const filter = checkerId ? { checkerId } : {};
      return CheckerAssignmentModel.find(filter).sort({ createdAt: -1 }).lean();
    },

    async findDuplicateAssignment({ checkerId, tripId, assignedDate }) {
      return CheckerAssignmentModel.findOne({
        checkerId,
        tripId,
        assignedDate,
        status: { $ne: 'Cancelled' },
      }).lean();
    },

    async createAssignments(entries) {
      const docs = await CheckerAssignmentModel.insertMany(entries);
      return docs.map((d) => d.toObject());
    },

    async addAuditLog(entry) {
      const doc = await AuditLogModel.create(entry);
      return doc.toObject();
    },

    async listAuditLogs() {
      return AuditLogModel.find({}).sort({ createdAt: -1 }).limit(50).lean();
    },

    async clearAllForTests() {
      await Promise.all([
        UserModel.deleteMany({}),
        OtpModel.deleteMany({}),
        BookingModel.deleteMany({}),
        TrustStatusModel.deleteMany({}),
        CheckerAssignmentModel.deleteMany({}),
        AuditLogModel.deleteMany({}),
      ]);
      await this.ensureDefaultTrips();
    },
  };
}
