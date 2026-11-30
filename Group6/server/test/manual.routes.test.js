import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import express from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { Booking } from "../models/Booking.js";
import { CheckInRecord } from "../models/CheckInRecord.js";
import { Trip } from "../models/Trip.js";
import { User } from "../models/User.js";
import manualRouter from "../routes/manual.routes.js";

const initialBookings = [
  {
    bookingId: "BK-801",
    bookingRef: "COU-26-801",
    tripId: "TRIP-101",
    studentId: "12208019",
    studentName: "Rony Ahmed",
    department: "CSE, 8th Batch",
    seatNumber: "A1",
    status: "CONFIRMED",
    boardedAt: null,
    checkedInBy: null,
    checkInMethod: null,
  },
  {
    bookingId: "BK-802",
    bookingRef: "COU-26-802",
    tripId: "TRIP-101",
    studentId: "12208020",
    studentName: "Saqib Al Hasan",
    department: "ICT, 9th Batch",
    seatNumber: "A2",
    status: "CONFIRMED",
    boardedAt: null,
    checkedInBy: null,
    checkInMethod: null,
  },
  {
    bookingId: "BK-803",
    bookingRef: "COU-26-803",
    tripId: "TRIP-101",
    studentId: "12208025",
    studentName: "Tanvir Hasan",
    department: "Pharmacy, 7th Batch",
    seatNumber: "B1",
    status: "CONFIRMED",
    boardedAt: null,
    checkedInBy: null,
    checkInMethod: null,
  },
];

const originalMethods = {};
let bookings;
let checkInRecords;
let server;
let baseUrl;
let authorization;

function createQuery(resolve) {
  let maxResults = Infinity;
  const query = {
    select() {
      return query;
    },
    sort() {
      return query;
    },
    limit(limit) {
      maxResults = limit;
      return query;
    },
    lean() {
      return Promise.resolve(resolve(maxResults));
    },
    exec() {
      return Promise.resolve(resolve(maxResults));
    },
    then(onFulfilled, onRejected) {
      return Promise.resolve(resolve(maxResults)).then(onFulfilled, onRejected);
    },
  };
  return query;
}

function matchesFilter(booking, filter) {
  if (filter.bookingId && booking.bookingId !== filter.bookingId) return false;
  if (filter.tripId && booking.tripId !== filter.tripId) return false;
  if (filter.status && booking.status !== filter.status) return false;
  if (filter.$or) {
    return filter.$or.some((condition) => {
      const [field, expression] = Object.entries(condition)[0];
      return expression.test(booking[field]);
    });
  }
  return true;
}

function resetData() {
  bookings = structuredClone(initialBookings);
  checkInRecords = [];
}

describe("manual check-in routes", { concurrency: false }, () => {
  before(async () => {
    originalMethods.userFindById = User.findById;
    originalMethods.tripExists = Trip.exists;
    originalMethods.bookingFind = Booking.find;
    originalMethods.bookingFindOne = Booking.findOne;
    originalMethods.bookingFindOneAndUpdate = Booking.findOneAndUpdate;
    originalMethods.checkInFindOneAndUpdate = CheckInRecord.findOneAndUpdate;

    User.findById = () => ({
      select: () => ({
        lean: async () => ({
          _id: "checker-1",
          name: "Checker Staff",
          role: "CHECKER",
          assignedTripIds: ["TRIP-101", "TRIP-999"],
        }),
      }),
    });
    Trip.exists = async ({ tripId }) =>
      tripId === "TRIP-101" ? { tripId } : null;
    Booking.find = (filter) =>
      createQuery((limit) =>
        bookings.filter((booking) => matchesFilter(booking, filter)).slice(0, limit)
      );
    Booking.findOne = (filter) =>
      createQuery(() =>
        bookings.find((booking) => matchesFilter(booking, filter)) || null
      );
    Booking.findOneAndUpdate = (filter, update) =>
      createQuery(() => {
        const booking = bookings.find((item) => matchesFilter(item, filter));
        if (!booking) return null;
        Object.assign(booking, update.$set);
        return booking;
      });
    CheckInRecord.findOneAndUpdate = async (filter, update) => {
      const existing = checkInRecords.find(
        (record) => record.bookingId === filter.bookingId
      );
      if (existing) Object.assign(existing, update.$set);
      else checkInRecords.push({ bookingId: filter.bookingId, ...update.$set });
    };

    const app = express();
    app.use(express.json());
    app.use("/api/check-in/manual", manualRouter);
    server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}/api/check-in/manual`;
    authorization = `Bearer ${jwt.sign({ sub: "checker-1" }, env.JWT_SECRET)}`;
  });

  after(async () => {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    User.findById = originalMethods.userFindById;
    Trip.exists = originalMethods.tripExists;
    Booking.find = originalMethods.bookingFind;
    Booking.findOne = originalMethods.bookingFindOne;
    Booking.findOneAndUpdate = originalMethods.bookingFindOneAndUpdate;
    CheckInRecord.findOneAndUpdate = originalMethods.checkInFindOneAndUpdate;
  });

  beforeEach(resetData);

  async function request(path, { method = "GET", body } = {}) {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        Authorization: authorization,
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { response, data: await response.json() };
  }

  it("searches passengers case-insensitively and limits results to ten", async () => {
    bookings = Array.from({ length: 12 }, (_, index) => ({
      ...initialBookings[0],
      bookingId: `BK-${900 + index}`,
      bookingRef: `COU-26-${900 + index}`,
      studentId: `12208${100 + index}`,
      studentName: `Rider ${index}`,
      seatNumber: `A${index + 1}`,
    }));

    const { response, data } = await request(
      "/search?tripId=TRIP-101&q=RIDER"
    );
    assert.equal(response.status, 200);
    assert.equal(data.success, true);
    assert.equal(data.matches.length, 10);
    assert.ok(data.messageBn);
  });

  it("checks in a confirmed passenger and records the manual method", async () => {
    const { response, data } = await request("", {
      method: "POST",
      body: { bookingId: "BK-801", tripId: "TRIP-101" },
    });

    assert.equal(response.status, 200);
    assert.equal(data.booking.status, "BOARDED");
    assert.equal(bookings[0].checkInMethod, "MANUAL");
    assert.equal(checkInRecords[0].method, "MANUAL");
    assert.ok(data.messageBn);
  });

  it("rejects ambiguous names without checking anyone in", async () => {
    bookings.push({
      ...initialBookings[0],
      bookingId: "BK-804",
      bookingRef: "COU-26-804",
      studentId: "12208031",
      seatNumber: "B2",
    });

    const { response, data } = await request("", {
      method: "POST",
      body: { query: "Rony Ahmed", tripId: "TRIP-101" },
    });

    assert.equal(response.status, 409);
    assert.equal(data.code, "AMBIGUOUS_MATCH");
    assert.equal(data.matches.length, 2);
    assert.ok(bookings.every((booking) => booking.status === "CONFIRMED"));
  });

  it("rejects duplicate boarding and no-show passengers", async () => {
    bookings[0].status = "BOARDED";
    const duplicate = await request("", {
      method: "POST",
      body: { bookingId: "BK-801", tripId: "TRIP-101" },
    });
    assert.equal(duplicate.response.status, 409);
    assert.equal(duplicate.data.code, "ALREADY_BOARDED");

    bookings[0].status = "NO_SHOW";
    const noShow = await request("", {
      method: "POST",
      body: { bookingId: "BK-801", tripId: "TRIP-101" },
    });
    assert.equal(noShow.response.status, 409);
    assert.equal(noShow.data.code, "NO_SHOW");
  });

  it("rejects missing search input and unknown trips", async () => {
    const empty = await request("/search?tripId=TRIP-101&q=%20");
    assert.equal(empty.response.status, 400);
    assert.equal(empty.data.code, "INVALID_SEARCH");

    const unknownTrip = await request("", {
      method: "POST",
      body: { bookingId: "BK-801", tripId: "TRIP-999" },
    });
    assert.equal(unknownTrip.response.status, 404);
    assert.equal(unknownTrip.data.code, "TRIP_NOT_FOUND");
  });
});
