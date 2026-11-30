import { Router } from "express";
import { Trip } from "../models/Trip.js";
import { Booking } from "../models/Booking.js";
import { CheckInRecord } from "../models/CheckInRecord.js";
import {
  requireAuth,
  requireRole,
  requireAssignedTrip,
} from "../middleware/auth.js";

// Owned by Member 4 (FR-G6-07: Live Boarding Roster & No-Show Management)
// Mounted at /api/check-in/roster
const router = Router();

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/check-in/roster/:tripId
// চেকারের assigned trip-এর সব যাত্রীর লাইভ রোস্টার + stats রিটার্ন করে
// ─────────────────────────────────────────────────────────────────────────────
router.get(
  "/:tripId",
  requireAuth,
  requireRole("CHECKER", "ADMIN"),
  requireAssignedTrip,
  async (req, res) => {
    try {
      const { tripId } = req.params;

      // Trip খুঁজে বের করো
      const trip = await Trip.findOne({ tripId }).lean();
      if (!trip) {
        return res.status(404).json({
          success: false,
          code: "TRIP_NOT_FOUND",
          message: `Trip '${tripId}' not found.`,
          messageBn: `'${tripId}' ট্রিপটি খুঁজে পাওয়া যায়নি।`,
        });
      }

      // ওই ট্রিপের সব বুকিং এনে সিট নম্বর অনুযায়ী সর্ট করো
      const bookings = await Booking.find({ tripId })
        .sort({ seatNumber: 1 })
        .lean();

      // Stats হিসাব করো
      const total = bookings.length;
      const boarded = bookings.filter((b) => b.status === "BOARDED").length;
      const noShow = bookings.filter((b) => b.status === "NO_SHOW").length;
      const notYetBoarded = total - boarded - noShow;

      // Roster অ্যারে তৈরি করো (প্রতিটি যাত্রীর তথ্যসহ)
      const roster = bookings.map((b) => ({
        bookingId: b.bookingId,
        bookingRef: b.bookingRef,
        seatNumber: b.seatNumber,
        studentName: b.studentName,
        studentId: b.studentId,
        department: b.department,
        status: b.status,
        boardedAt: b.boardedAt || null,
        checkedInBy: b.checkedInBy || null,
        checkInMethod: b.checkInMethod || null,
      }));

      return res.json({
        success: true,
        tripId,
        trip: {
          busNumber: trip.busNumber,
          route: trip.route,
          routeBn: trip.routeBn,
          departureTime: trip.departureTime,
          tripDate: trip.tripDate,
          capacity: trip.capacity,
        },
        stats: {
          total,
          boarded,
          notYetBoarded,
          noShow,
        },
        roster,
        fetchedAt: new Date().toISOString(),
      });
    } catch (err) {
      console.error("[roster] GET /:tripId error:", err);
      return res.status(500).json({
        success: false,
        code: "SERVER_ERROR",
        message: "Failed to fetch roster due to a server error.",
        messageBn: "সার্ভার সমস্যার কারণে রোস্টার লোড করা যায়নি।",
      });
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// PATCH /api/check-in/roster/:bookingId/no-show
// বুকিং BOARDED না হলে NO_SHOW মার্ক করে এবং CheckInRecord সেভ করে।
// ইতিমধ্যে BOARDED হলে 409 রিটার্ন করে।
// ─────────────────────────────────────────────────────────────────────────────
router.patch(
  "/:bookingId/no-show",
  requireAuth,
  requireRole("CHECKER", "ADMIN"),
  async (req, res) => {
    try {
      const { bookingId } = req.params;

      const booking = await Booking.findOne({ bookingId });
      if (!booking) {
        return res.status(404).json({
          success: false,
          code: "BOOKING_NOT_FOUND",
          message: `Booking '${bookingId}' not found.`,
          messageBn: `'${bookingId}' বুকিং রেকর্ড পাওয়া যায়নি।`,
        });
      }

      // যদি ইতিমধ্যে BOARDED হয়ে গেছে → 409
      if (booking.status === "BOARDED") {
        const boardedTime = booking.boardedAt
          ? new Date(booking.boardedAt).toLocaleTimeString("bn-BD")
          : "";
        return res.status(409).json({
          success: false,
          code: "ALREADY_BOARDED",
          message: `Passenger already boarded at ${boardedTime}. Cannot mark as No-Show.`,
          messageBn: `যাত্রী ইতিমধ্যে ${boardedTime} বাসে উঠেছেন। No-Show মার্ক করা সম্ভব নয়।`,
          booking,
        });
      }

      // ইতিমধ্যে NO_SHOW হলে idempotent response
      if (booking.status === "NO_SHOW") {
        return res.json({
          success: true,
          code: "ALREADY_NO_SHOW",
          message: `Booking '${bookingId}' is already marked as No-Show.`,
          messageBn: `'${bookingId}' বুকিংটি ইতিমধ্যে No-Show মার্ক করা আছে।`,
          booking,
        });
      }

      const now = new Date();

      // Booking status আপডেট করো
      booking.status = "NO_SHOW";
      await booking.save();

      // CheckInRecord-এ NO_SHOW রেকর্ড সেভ করো
      await CheckInRecord.findOneAndUpdate(
        { bookingId: booking.bookingId },
        {
          bookingId: booking.bookingId,
          tripId: booking.tripId,
          status: "NO_SHOW",
          boardedAt: null,
          checkedInBy: req.user.name,
          method: "MANUAL",
          syncedAt: now,
        },
        { upsert: true, returnDocument: "after" }
      );

      return res.json({
        success: true,
        code: "NO_SHOW_MARKED",
        message: `Seat ${booking.seatNumber} (${booking.studentName}) marked as No-Show.`,
        messageBn: `সিট ${booking.seatNumber} (${booking.studentName}) No-Show হিসেবে চিহ্নিত করা হয়েছে।`,
        booking,
      });
    } catch (err) {
      console.error("[roster] PATCH /:bookingId/no-show error:", err);
      return res.status(500).json({
        success: false,
        code: "SERVER_ERROR",
        message: "Failed to mark No-Show due to a server error.",
        messageBn: "সার্ভার সমস্যার কারণে No-Show মার্ক করা যায়নি।",
      });
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/check-in/roster/:tripId/occupancy
// Group 10 Integration-এর জন্য: { tripId, capacity, boardedCount, totalBooked }
// ─────────────────────────────────────────────────────────────────────────────
router.get(
  "/:tripId/occupancy",
  requireAuth,
  requireRole("CHECKER", "ADMIN"),
  requireAssignedTrip,
  async (req, res) => {
    try {
      const { tripId } = req.params;

      const trip = await Trip.findOne({ tripId }).lean();
      if (!trip) {
        return res.status(404).json({
          success: false,
          code: "TRIP_NOT_FOUND",
          message: `Trip '${tripId}' not found.`,
          messageBn: `'${tripId}' ট্রিপটি খুঁজে পাওয়া যায়নি।`,
        });
      }

      const [boardedCount, totalBooked] = await Promise.all([
        Booking.countDocuments({ tripId, status: "BOARDED" }),
        Booking.countDocuments({ tripId }),
      ]);

      return res.json({
        success: true,
        tripId,
        capacity: trip.capacity,
        boardedCount,
        totalBooked,
        fetchedAt: new Date().toISOString(),
      });
    } catch (err) {
      console.error("[roster] GET /:tripId/occupancy error:", err);
      return res.status(500).json({
        success: false,
        code: "SERVER_ERROR",
        message: "Failed to fetch occupancy data.",
        messageBn: "অকুপেন্সি ডেটা লোড করা যায়নি।",
      });
    }
  }
);

export default router;
