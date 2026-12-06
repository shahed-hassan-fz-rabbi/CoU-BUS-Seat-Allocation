import { Router } from "express";
import { Trip } from "../models/Trip.js";
import { Booking } from "../models/Booking.js";
import { BoardingPass } from "../models/BoardingPass.js";
import { CheckInRecord } from "../models/CheckInRecord.js";
import { decryptQrToken } from "../utils/qrCrypto.js";
import { requireAuth, requireRole, requireAssignedTrip } from "../middleware/auth.js";
import { seedDatabase } from "../seed/seed.js";

const router = Router();

// POST /api/check-in/verify - FR-G6-04 & FR-G6-05
router.post(
  "/verify",
  requireAuth,
  requireRole("CHECKER", "ADMIN"),
  requireAssignedTrip,
  async (req, res) => {
    try {
      const { qrToken, tripId } = req.body || {};

      if (!qrToken || !tripId) {
        return res.status(400).json({
          success: false,
          code: "INVALID_REQUEST",
          message: "Both qrToken and active tripId are required.",
          messageBn: "QR টোকেন এবং সক্রিয় ট্রিপ আইডি প্রয়োজন।",
        });
      }

      // 1. Decrypt & authenticate AES-256-GCM QR payload
      let payload;
      try {
        payload = decryptQrToken(qrToken.trim());
      } catch (err) {
        const isExpired = err.code === "EXPIRED_QR";
        return res.status(400).json({
          success: false,
          code: isExpired ? "EXPIRED_QR" : "INVALID_QR",
          message: isExpired
            ? "This QR boarding pass has expired."
            : "Invalid or tampered QR boarding pass.",
          messageBn: isExpired
            ? "এই QR বোর্ডিং পাসটির মেয়াদ শেষ হয়ে গেছে।"
            : "QR কোডটি অবৈধ বা বিকৃত।",
        });
      }

      // 2. Lookup active trip & booking
      const [activeTrip, booking, passDoc] = await Promise.all([
        Trip.findOne({ tripId }).lean(),
        Booking.findOne({ bookingId: payload.bid }),
        BoardingPass.findOne({ bookingId: payload.bid }).lean(),
      ]);

      if (!activeTrip) {
        return res.status(404).json({
          success: false,
          code: "TRIP_NOT_FOUND",
          message: "Active trip not found.",
          messageBn: "নির্বাচিত ট্রিপটি খুঁজে পাওয়া যায়নি।",
        });
      }

      if (!booking || passDoc?.isRevoked) {
        return res.status(404).json({
          success: false,
          code: "BOOKING_NOT_FOUND",
          message: "Booking record not found or pass was revoked.",
          messageBn: "বুকিং রেকর্ড পাওয়া যায়নি বা পাসটি বাতিল করা হয়েছে।",
        });
      }

      // 3. Trip match validation
      if (booking.tripId !== tripId || payload.tid !== tripId) {
        return res.status(400).json({
          success: false,
          code: "TRIP_MISMATCH",
          message: `Pass is for trip ${booking.tripId}, not ${tripId}.`,
          messageBn: `এই পাসটি ${booking.tripId} ট্রিপের জন্য, বর্তমান ট্রিপ ${tripId}-এর নয়।`,
        });
      }

      // 4. Date match validation (FR-G6-05)
      if (payload.dt !== activeTrip.tripDate) {
        return res.status(400).json({
          success: false,
          code: "DATE_MISMATCH",
          message: `Pass is valid for ${payload.dt}, not ${activeTrip.tripDate}.`,
          messageBn: `এই পাসটি ${payload.dt} তারিখের জন্য, আজকের ট্রিপের (${activeTrip.tripDate}) নয়।`,
        });
      }

      // 5. Duplicate boarding check
      if (booking.status === "BOARDED") {
        const boardedTime = booking.boardedAt
          ? new Date(booking.boardedAt).toLocaleTimeString()
          : "";
        return res.status(409).json({
          success: false,
          code: "ALREADY_BOARDED",
          message: `Already boarded at ${boardedTime} by ${booking.checkedInBy || "Checker"}.`,
          messageBn: `এই পাসটি ইতিমধ্যে ব্যবহার করা হয়েছে (${boardedTime})।`,
          booking,
        });
      }

      // 6. Mark as BOARDED + record timestamp
      const now = new Date();
      booking.status = "BOARDED";
      booking.boardedAt = now;
      booking.checkedInBy = req.user.name;
      booking.checkInMethod = "QR_SCAN";
      await booking.save();

      await CheckInRecord.findOneAndUpdate(
        { bookingId: booking.bookingId },
        {
          bookingId: booking.bookingId,
          tripId: booking.tripId,
          status: "BOARDED",
          boardedAt: now,
          checkedInBy: req.user.name,
          method: "QR_SCAN",
          syncedAt: now,
        },
        { upsert: true, returnDocument: "after" }
      );

      res.json({
        success: true,
        code: "SUCCESS",
        message: `Boarding verified for seat ${booking.seatNumber} (${booking.studentName}).`,
        messageBn: `সিট ${booking.seatNumber} (${booking.studentName})-এর বোর্ডিং সফলভাবে নিশ্চিত হয়েছে।`,
        booking,
      });
    } catch {
      res.status(500).json({
        success: false,
        code: "SERVER_ERROR",
        message: "Verification failed due to a server error.",
        messageBn: "সার্ভার সমস্যার কারণে ভেরিফিকেশন সম্পন্ন হয়নি।",
      });
    }
  }
);

// POST /api/check-in/reset - Admin/Demo reset to seeded Atlas state
router.post("/reset", requireAuth, requireRole("ADMIN", "CHECKER"), async (req, res) => {
  try {
    const summary = await seedDatabase();
    res.json({
      success: true,
      message: "Demo data reset to initial state.",
      messageBn: "ডেমো ডেটা প্রাথমিক অবস্থায় রিসেট করা হয়েছে।",
      summary,
    });
  } catch {
    res.status(500).json({
      success: false,
      code: "SERVER_ERROR",
      message: "Failed to reset demo data.",
      messageBn: "ডেটা রিসেট করা যায়নি।",
    });
  }
});

export default router;
