import { Router } from "express";
import { Booking } from "../models/Booking.js";
import { CheckInRecord } from "../models/CheckInRecord.js";
import { Trip } from "../models/Trip.js";
import {
  requireAssignedTrip,
  requireAuth,
  requireRole,
} from "../middleware/auth.js";

const router = Router();
const allowedChecker = [
  requireAuth,
  requireRole("CHECKER", "ADMIN"),
  requireAssignedTrip,
];
const bookingFields =
  "bookingId bookingRef tripId studentId studentName department seatNumber status boardedAt checkedInBy checkInMethod";

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function sendError(res, status, code, message, messageBn, extra = {}) {
  return res.status(status).json({
    success: false,
    code,
    message,
    messageBn,
    ...extra,
  });
}

function publicBooking(booking) {
  return {
    bookingId: booking.bookingId,
    bookingRef: booking.bookingRef,
    studentId: booking.studentId,
    studentName: booking.studentName,
    department: booking.department,
    seatNumber: booking.seatNumber,
    status: booking.status,
    boardedAt: booking.boardedAt,
    checkedInBy: booking.checkedInBy,
  };
}

async function findMatches(query, tripId, exactOnly = false) {
  const escaped = escapeRegex(query.trim());
  const expression = new RegExp(
    exactOnly ? `^${escaped}$` : escaped,
    "i"
  );
  return Booking.find({
    tripId,
    $or: [
      { studentName: expression },
      { studentId: expression },
      { bookingRef: expression },
    ],
  })
    .select(bookingFields)
    .sort({ seatNumber: 1 })
    .limit(10)
    .lean();
}

router.get(
  "/search",
  ...allowedChecker,
  async (req, res) => {
    const tripId =
      typeof req.query.tripId === "string" ? req.query.tripId.trim() : "";
    const query = typeof req.query.q === "string" ? req.query.q.trim() : "";

    if (!tripId || !query) {
      return sendError(
        res,
        400,
        "INVALID_SEARCH",
        "Trip ID and a search query are required.",
        "ট্রিপ আইডি এবং সার্চের জন্য নাম, স্টুডেন্ট আইডি বা বুকিং রেফারেন্স দিন।"
      );
    }

    try {
      const tripExists = await Trip.exists({ tripId });
      if (!tripExists) {
        return sendError(
          res,
          404,
          "TRIP_NOT_FOUND",
          "Active trip not found.",
          "নির্বাচিত ট্রিপটি খুঁজে পাওয়া যায়নি।"
        );
      }

      const matches = await findMatches(query, tripId);
      return res.json({
        success: true,
        message: "Search completed.",
        messageBn: "সার্চ সম্পন্ন হয়েছে।",
        matches: matches.map(publicBooking),
      });
    } catch {
      return sendError(
        res,
        500,
        "SERVER_ERROR",
        "Passenger search failed due to a server error.",
        "সার্ভার সমস্যার কারণে যাত্রী খোঁজা যায়নি।"
      );
    }
  }
);

router.post(
  "/",
  ...allowedChecker,
  async (req, res) => {
    const { bookingId, query, tripId } = req.body || {};
    const activeTripId = typeof tripId === "string" ? tripId.trim() : "";
    const searchQuery = typeof query === "string" ? query.trim() : "";
    const requestedBookingId =
      typeof bookingId === "string" ? bookingId.trim() : "";

    if (!activeTripId || (!requestedBookingId && !searchQuery)) {
      return sendError(
        res,
        400,
        "INVALID_REQUEST",
        "Trip ID and a booking ID or search query are required.",
        "ট্রিপ আইডি এবং বুকিং আইডি অথবা সার্চের তথ্য দিতে হবে।"
      );
    }

    try {
      const tripExists = await Trip.exists({ tripId: activeTripId });
      if (!tripExists) {
        return sendError(
          res,
          404,
          "TRIP_NOT_FOUND",
          "Active trip not found.",
          "নির্বাচিত ট্রিপটি খুঁজে পাওয়া যায়নি।"
        );
      }

      let booking;
      if (requestedBookingId) {
        booking = await Booking.findOne({
          bookingId: requestedBookingId,
          tripId: activeTripId,
        })
          .select(bookingFields)
          .exec();
      } else {
        let matches = await findMatches(searchQuery, activeTripId, true);
        if (matches.length === 0) {
          matches = await findMatches(searchQuery, activeTripId);
        }

        if (matches.length > 1) {
          return sendError(
            res,
            409,
            "AMBIGUOUS_MATCH",
            "Multiple passengers found. Choose a passenger using their Student ID or booking reference.",
            "একাধিক যাত্রী পাওয়া গেছে। নির্দিষ্ট যাত্রী বেছে নিতে স্টুডেন্ট আইডি বা বুকিং রেফারেন্স ব্যবহার করুন।",
            { matches: matches.map(publicBooking) }
          );
        }

        booking = matches[0]
          ? await Booking.findOne({ bookingId: matches[0].bookingId }).select(bookingFields)
          : null;
      }

      if (!booking) {
        return sendError(
          res,
          404,
          "NOT_FOUND",
          "No matching passenger was found on this trip.",
          "এই ট্রিপের যাত্রী তালিকায় কোনো মিল পাওয়া যায়নি।"
        );
      }

      if (booking.status === "BOARDED") {
        return sendError(
          res,
          409,
          "ALREADY_BOARDED",
          "This passenger has already boarded.",
          "এই যাত্রী ইতিমধ্যে বাসে উঠেছেন।",
          { booking: publicBooking(booking) }
        );
      }

      if (booking.status === "NO_SHOW") {
        return sendError(
          res,
          409,
          "NO_SHOW",
          "This passenger is marked as no-show.",
          "এই যাত্রীকে অনুপস্থিত হিসেবে চিহ্নিত করা হয়েছে।",
          { booking: publicBooking(booking) }
        );
      }

      const now = new Date();
      const boardedBooking = await Booking.findOneAndUpdate(
        {
          bookingId: booking.bookingId,
          tripId: activeTripId,
          status: "CONFIRMED",
        },
        {
          $set: {
            status: "BOARDED",
            boardedAt: now,
            checkedInBy: req.user.name,
            checkInMethod: "MANUAL",
          },
        },
        { new: true, runValidators: true }
      )
        .select(bookingFields)
        .exec();

      if (!boardedBooking) {
        const latestBooking = await Booking.findOne({
          bookingId: booking.bookingId,
        })
          .select(bookingFields)
          .lean();

        const conflictCode =
          latestBooking?.status === "BOARDED"
            ? "ALREADY_BOARDED"
            : latestBooking?.status === "NO_SHOW"
              ? "NO_SHOW"
              : "CHECKIN_CONFLICT";
        const conflictMessage =
          conflictCode === "ALREADY_BOARDED"
            ? "This passenger has already boarded."
            : conflictCode === "NO_SHOW"
              ? "This passenger is marked as no-show."
              : "This booking is no longer eligible for check-in.";
        const conflictMessageBn =
          conflictCode === "ALREADY_BOARDED"
            ? "এই যাত্রী ইতিমধ্যে বাসে উঠেছেন।"
            : conflictCode === "NO_SHOW"
              ? "এই যাত্রীকে অনুপস্থিত হিসেবে চিহ্নিত করা হয়েছে।"
              : "এই বুকিংটি আর চেক-ইনের উপযুক্ত নয়।";
        return sendError(
          res,
          409,
          conflictCode,
          conflictMessage,
          conflictMessageBn,
          latestBooking ? { booking: publicBooking(latestBooking) } : {}
        );
      }

      await CheckInRecord.findOneAndUpdate(
        { bookingId: boardedBooking.bookingId },
        {
          $set: {
            tripId: activeTripId,
            status: "BOARDED",
            boardedAt: now,
            checkedInBy: req.user.name,
            method: "MANUAL",
            syncedAt: now,
          },
        },
        {
          upsert: true,
          returnDocument: "after",
          runValidators: true,
          setDefaultsOnInsert: true,
        }
      );

      return res.json({
        success: true,
        code: "SUCCESS",
        message: `Manual check-in completed for seat ${boardedBooking.seatNumber} (${boardedBooking.studentName}).`,
        messageBn: `সিট ${boardedBooking.seatNumber} (${boardedBooking.studentName})-এর ম্যানুয়াল চেক-ইন সম্পন্ন হয়েছে।`,
        booking: publicBooking(boardedBooking),
      });
    } catch {
      return sendError(
        res,
        500,
        "SERVER_ERROR",
        "Manual check-in failed due to a server error.",
        "সার্ভার সমস্যার কারণে ম্যানুয়াল চেক-ইন সম্পন্ন হয়নি।"
      );
    }
  }
);

export default router;
