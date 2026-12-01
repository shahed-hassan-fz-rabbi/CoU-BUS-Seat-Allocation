import bcrypt from "bcryptjs";
import { fileURLToPath } from "url";
import path from "path";
import { connectDB } from "../config/db.js";
import { User } from "../models/User.js";
import { Trip } from "../models/Trip.js";
import { Booking } from "../models/Booking.js";
import { BoardingPass } from "../models/BoardingPass.js";
import { CheckInRecord } from "../models/CheckInRecord.js";

export async function seedDatabase() {
  const passwordHash = await bcrypt.hash("123456", 10);

  await Promise.all([
    Trip.deleteMany({}),
    Booking.deleteMany({}),
    BoardingPass.deleteMany({}),
    CheckInRecord.deleteMany({}),
  ]);

  const userSeeds = [
    {
      email: "rider@cou.ac.bd",
      passwordHash,
      name: "Rony Ahmed",
      studentId: "12208019",
      department: "CSE, 8th Batch",
      role: "RIDER",
      assignedTripIds: [],
    },
    {
      email: "rider2@cou.ac.bd",
      passwordHash,
      name: "Saqib Al Hasan",
      studentId: "12208020",
      department: "ICT, 9th Batch",
      role: "RIDER",
      assignedTripIds: [],
    },
    {
      email: "checker@cou.ac.bd",
      passwordHash,
      name: "Rafiqul Islam",
      studentId: null,
      department: "Transport Office",
      role: "CHECKER",
      assignedTripIds: ["TRIP-101"],
    },
    {
      email: "admin@cou.ac.bd",
      passwordHash,
      name: "Transport Admin",
      studentId: null,
      department: "Transport Office",
      role: "ADMIN",
      assignedTripIds: ["TRIP-101", "TRIP-102"],
    },
  ];

  // Upsert users by email so existing User._id (and active JWT sessions) survive demo resets
  const users = await Promise.all(
    userSeeds.map((u) =>
      User.findOneAndUpdate(
        { email: u.email },
        { $set: u },
        { upsert: true, returnDocument: "after" }
      )
    )
  );

  const [rider1, rider2] = users;

  await Trip.insertMany([
    {
      tripId: "TRIP-101",
      busNumber: "CoU-BUS-04 (Red Bus)",
      route: "Campus ⇄ Kandirpar",
      routeBn: "ক্যাম্পাস ⇄ কান্দিরপাড়",
      direction: "To Campus",
      departureTime: "08:30 AM",
      tripDate: "2026-10-28",
      capacity: 40,
      checkerName: "Rafiqul Islam",
    },
    {
      tripId: "TRIP-102",
      busNumber: "CoU-BUS-07 (Staff Coaster)",
      route: "Campus ⇄ Kotbari",
      routeBn: "ক্যাম্পাস ⇄ কোটবাড়ি",
      direction: "To Kotbari",
      departureTime: "02:15 PM",
      tripDate: "2026-10-28",
      capacity: 28,
      checkerName: "Abdul Karim",
    },
  ]);

  const bookings = await Booking.insertMany([
    {
      bookingId: "BK-801",
      bookingRef: "COU-26-801",
      tripId: "TRIP-101",
      userId: rider1._id,
      studentId: "12208019",
      studentName: "Rony Ahmed",
      department: "CSE, 8th Batch",
      seatNumber: "A1",
      status: "CONFIRMED",
    },
    {
      bookingId: "BK-802",
      bookingRef: "COU-26-802",
      tripId: "TRIP-101",
      userId: rider2._id,
      studentId: "12208020",
      studentName: "Saqib Al Hasan",
      department: "ICT, 9th Batch",
      seatNumber: "A2",
      status: "CONFIRMED",
    },
    {
      bookingId: "BK-803",
      bookingRef: "COU-26-803",
      tripId: "TRIP-101",
      userId: rider2._id,
      studentId: "12208025",
      studentName: "Tanvir Hasan",
      department: "Pharmacy, 7th Batch",
      seatNumber: "B1",
      status: "CONFIRMED",
    },
    {
      bookingId: "BK-804",
      bookingRef: "COU-26-804",
      tripId: "TRIP-101",
      userId: rider2._id,
      studentId: "12208031",
      studentName: "Nayeem Rahman",
      department: "Physics, 8th Batch",
      seatNumber: "B2",
      status: "CONFIRMED",
    },
    {
      bookingId: "BK-805",
      bookingRef: "COU-26-805",
      tripId: "TRIP-101",
      userId: rider2._id,
      studentId: "12208044",
      studentName: "Mehedi Hasan",
      department: "Mathematics, 6th Batch",
      seatNumber: "C1",
      status: "CONFIRMED",
    },
    {
      bookingId: "BK-806",
      bookingRef: "COU-26-806",
      tripId: "TRIP-102",
      userId: rider1._id,
      studentId: "12208019",
      studentName: "Rony Ahmed",
      department: "CSE, 8th Batch",
      seatNumber: "A3",
      status: "CONFIRMED",
    },
  ]);

  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  await BoardingPass.insertMany(
    bookings.map((b) => ({
      bookingId: b.bookingId,
      tripId: b.tripId,
      seatNumber: b.seatNumber,
      tripDate: "2026-10-28",
      tokenVersion: 1,
      expiresAt,
      isRevoked: false,
    }))
  );

  return { users: users.length, trips: 2, bookings: bookings.length };
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  connectDB()
    .then(() => seedDatabase())
    .then((summary) => {
      console.log("[SEED] Completed:", summary);
      process.exit(0);
    })
    .catch((err) => {
      console.error("[SEED] Failed:", err.message);
      process.exit(1);
    });
}
