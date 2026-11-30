import { Router } from "express";
import { Trip } from "../models/Trip.js";
import { Booking } from "../models/Booking.js";
import { BoardingPass } from "../models/BoardingPass.js";
import { CheckInRecord } from "../models/CheckInRecord.js";
import { decryptQrToken } from "../utils/qrCrypto.js";
import { requireAuth, requireRole, requireAssignedTrip } from "../middleware/auth.js";

const router = Router();

router.post("/", requireAuth, requireRole("CHECKER", "ADMIN"), requireAssignedTrip, async (req, res) => {
  try {
  const { tripId, items } = req.body || {};
  if (typeof tripId !== "string" || !tripId.trim() || !Array.isArray(items)) {
    return res.status(400).json({
      success: false,
      code: "INVALID_REQUEST",
      message: "tripId and an items array are required.",
      summary: { total: Array.isArray(items) ? items.length : 0, synced: 0, duplicates: 0, failed: 0 },
      details: [],
    });
  }

  const trip = await Trip.findOne({ tripId }).lean();
  if (!trip) {
    return res.status(404).json({
      success: false,
      code: "TRIP_NOT_FOUND",
      message: "Trip not found.",
      summary: { total: items.length, synced: 0, duplicates: 0, failed: items.length },
      details: items.map((item) => ({ clientQueueId: item?.clientQueueId || null, status: "TRIP_NOT_FOUND" })),
    });
  }

  const details = [];
  for (const item of items) {
    const clientQueueId = item?.clientQueueId || null;
    const fail = (status, message) => details.push({ clientQueueId, status, message });

    if (!clientQueueId || typeof item?.qrToken !== "string" || !item.qrToken.trim()) {
      fail("INVALID_ITEM", "Queue id and QR token are required.");
      continue;
    }

    const scannedAt = new Date(item.scannedAt);
    if (Number.isNaN(scannedAt.getTime())) {
      fail("INVALID_SCANNED_AT", "A valid scan timestamp is required.");
      continue;
    }

    let payload;
    try {
      payload = decryptQrToken(item.qrToken.trim());
    } catch (error) {
      fail(error.code === "EXPIRED_QR" ? "EXPIRED_QR" : "INVALID_QR", "QR token is invalid or expired.");
      continue;
    }

    if (payload.tid !== tripId) {
      fail("TRIP_MISMATCH", "Pass belongs to a different trip.");
      continue;
    }
    if (payload.dt !== trip.tripDate) {
      fail("DATE_MISMATCH", "Pass date does not match this trip.");
      continue;
    }

    const [booking, pass] = await Promise.all([
      Booking.findOne({ bookingId: payload.bid, tripId }),
      BoardingPass.findOne({ bookingId: payload.bid, tripId }).lean(),
    ]);
    if (!booking || !pass || pass.isRevoked || pass.tokenVersion !== payload.v || pass.seatNumber !== payload.st) {
      fail("BOOKING_NOT_FOUND", "Booking or active boarding pass was not found.");
      continue;
    }
    if (booking.status === "BOARDED") {
      if (booking.checkInMethod === "OFFLINE_SYNC") {
        try {
          await CheckInRecord.findOneAndUpdate(
            { bookingId: booking.bookingId },
            {
              $setOnInsert: {
                tripId,
                status: "BOARDED",
                boardedAt: booking.boardedAt || scannedAt,
                checkedInBy: booking.checkedInBy || req.user.name,
                method: "OFFLINE_SYNC",
                clientScannedAt: scannedAt,
                syncedAt: new Date(),
              },
            },
            { upsert: true, new: true, runValidators: true }
          );
        } catch (error) {
          fail("RECORD_SYNC_FAILED", error.message);
          continue;
        }
      }
      details.push({ clientQueueId, bookingId: booking.bookingId, status: "ALREADY_BOARDED" });
      continue;
    }
    if (booking.status !== "CONFIRMED") {
      fail("BOOKING_NOT_ELIGIBLE", `Booking status is ${booking.status}.`);
      continue;
    }

    // Conditional update makes simultaneous/retried batches idempotent.
    const boarded = await Booking.findOneAndUpdate(
      { _id: booking._id, status: "CONFIRMED" },
      { $set: { status: "BOARDED", checkInMethod: "OFFLINE_SYNC", boardedAt: scannedAt, checkedInBy: req.user.name } },
      { new: true }
    );
    if (!boarded) {
      details.push({ clientQueueId, bookingId: booking.bookingId, status: "ALREADY_BOARDED" });
      continue;
    }

    const syncedAt = new Date();
    try {
      await CheckInRecord.findOneAndUpdate(
        { bookingId: boarded.bookingId },
        {
          $set: {
            tripId,
            status: "BOARDED",
            boardedAt: scannedAt,
            checkedInBy: req.user.name,
            method: "OFFLINE_SYNC",
            clientScannedAt: scannedAt,
            syncedAt,
          },
        },
        { upsert: true, new: true, runValidators: true }
      );
      details.push({ clientQueueId, bookingId: boarded.bookingId, status: "SYNCED" });
    } catch (error) {
      // Keep the booking update idempotent; a retry can repair the record.
      details.push({ clientQueueId, bookingId: boarded.bookingId, status: "RECORD_SYNC_FAILED", message: error.message });
    }
  }

  const summary = {
    total: items.length,
    synced: details.filter((entry) => entry.status === "SYNCED").length,
    duplicates: details.filter((entry) => entry.status === "ALREADY_BOARDED").length,
    failed: details.filter((entry) => !["SYNCED", "ALREADY_BOARDED"].includes(entry.status)).length,
  };
  return res.json({ success: true, summary, details });
  } catch (error) {
    return res.status(500).json({
      success: false,
      code: "SYNC_FAILED",
      message: "Batch sync could not be completed.",
      error: error.message,
    });
  }
});

export default router;
