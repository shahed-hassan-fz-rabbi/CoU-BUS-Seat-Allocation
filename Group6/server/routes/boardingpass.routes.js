import { Router } from "express";
import { Trip } from "../models/Trip.js";
import { Booking } from "../models/Booking.js";
import { BoardingPass } from "../models/BoardingPass.js";
import { encryptQrToken } from "../utils/qrCrypto.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

// GET /api/boarding-pass/trips - Checkers see assigned trips, Riders/Admins see all
router.get("/trips", requireAuth, async (req, res) => {
  try {
    const filter =
      req.user.role === "CHECKER"
        ? { tripId: { $in: req.user.assignedTripIds } }
        : {};
    const trips = await Trip.find(filter).sort({ tripId: 1 }).lean();
    res.json({ success: true, trips });
  } catch {
    res.status(500).json({
      success: false,
      code: "SERVER_ERROR",
      message: "Failed to load trips.",
      messageBn: "ট্রিপের তালিকা লোড করা যায়নি।",
    });
  }
});

// GET /api/boarding-pass/bookings - Riders see own bookings, Admins/Checkers see all/assigned
router.get("/bookings", requireAuth, async (req, res) => {
  try {
    let filter = {};
    if (req.user.role === "RIDER") {
      filter = { userId: req.user.id };
    } else if (req.user.role === "CHECKER") {
      filter = { tripId: { $in: req.user.assignedTripIds } };
    }

    const bookings = await Booking.find(filter).sort({ bookingId: 1 }).lean();
    res.json({ success: true, bookings });
  } catch {
    res.status(500).json({
      success: false,
      code: "SERVER_ERROR",
      message: "Failed to load bookings.",
      messageBn: "বুকিং তালিকা লোড করা যায়নি।",
    });
  }
});

// GET /api/boarding-pass/:bookingId - FR-G6-01 & FR-G6-02
router.get("/:bookingId", requireAuth, async (req, res) => {
  try {
    const { bookingId } = req.params;
    const booking = await Booking.findOne({ bookingId }).lean();

    if (!booking) {
      return res.status(404).json({
        success: false,
        code: "BOOKING_NOT_FOUND",
        message: "Booking not found.",
        messageBn: "বুকিংটি খুঁজে পাওয়া যায়নি।",
      });
    }

    // NFR-8-01: Riders can only access their own boarding pass
    if (req.user.role === "RIDER" && booking.userId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        code: "FORBIDDEN",
        message: "You can only view your own boarding pass.",
        messageBn: "আপনি শুধু নিজের বোর্ডিং পাস দেখতে পারবেন।",
      });
    }

    const trip = await Trip.findOne({ tripId: booking.tripId }).lean();
    const tripDate = trip?.tripDate || "2026-10-28";

    let passDoc = await BoardingPass.findOne({ bookingId: booking.bookingId });
    if (!passDoc) {
      passDoc = await BoardingPass.create({
        bookingId: booking.bookingId,
        tripId: booking.tripId,
        seatNumber: booking.seatNumber,
        tripDate,
        tokenVersion: 1,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      });
    }

    // Encrypted non-PII QR payload
    const qrToken = encryptQrToken({
      bid: booking.bookingId,
      tid: booking.tripId,
      st: booking.seatNumber,
      dt: tripDate,
      v: passDoc.tokenVersion,
    });

    res.json({
      success: true,
      pass: {
        bookingId: booking.bookingId,
        bookingRef: booking.bookingRef,
        studentId: booking.studentId,
        studentName: booking.studentName,
        department: booking.department,
        seatNumber: booking.seatNumber,
        status: booking.status,
        boardedAt: booking.boardedAt,
        checkedInBy: booking.checkedInBy,
        trip: trip || {},
        qrToken,
      },
    });
  } catch {
    res.status(500).json({
      success: false,
      code: "SERVER_ERROR",
      message: "Failed to generate boarding pass.",
      messageBn: "বোর্ডিং পাস তৈরি করা যায়নি।",
    });
  }
});

export default router;
