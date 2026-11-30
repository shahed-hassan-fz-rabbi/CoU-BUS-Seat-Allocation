import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import express from "express";
import checkinRouter from "../routes/checkin.routes.js";
import { store } from "../data/mockStore.js";

describe("manual check-in API", { concurrency: false }, () => {
  let server;
  let baseUrl;

  before(async () => {
    const app = express();
    app.use(express.json());
    app.use("/api/check-in", checkinRouter);
    server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}/api/check-in/manual`;
  });

  after(async () => {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  });

  beforeEach(() => {
    store.reset();
  });

  async function postManualCheckIn(query, tripId = "TRIP-101") {
    const response = await fetch(baseUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query, tripId }),
    });
    return { response, body: await response.json() };
  }

  it("checks in by student ID, booking reference, and partial name", async () => {
    for (const [query, bookingId] of [
      ["12208019", "BK-801"],
      ["COU-26-802", "BK-802"],
      ["Tanvir", "BK-803"],
    ]) {
      store.reset();
      const { response, body } = await postManualCheckIn(query);
      assert.equal(response.status, 200);
      assert.equal(body.success, true);
      assert.equal(body.booking.id, bookingId);
      assert.equal(body.booking.checkInMethod, "MANUAL");
    }
  });

  it("rejects empty search input and unknown trips with the right status", async () => {
    const emptyResult = await postManualCheckIn("");
    assert.equal(emptyResult.response.status, 400);
    assert.equal(emptyResult.body.code, "INVALID_SEARCH");

    const missingTripResult = await postManualCheckIn("12208019", "");
    assert.equal(missingTripResult.response.status, 400);
    assert.equal(missingTripResult.body.code, "INVALID_REQUEST");

    const invalidTripResult = await postManualCheckIn("12208019", "TRIP-999");
    assert.equal(invalidTripResult.response.status, 404);
    assert.equal(invalidTripResult.body.code, "TRIP_NOT_FOUND");
  });

  it("returns not found when no rider matches", async () => {
    const { response, body } = await postManualCheckIn("Unknown Student");
    assert.equal(response.status, 404);
    assert.equal(body.code, "NOT_FOUND");
  });

  it("returns candidate records instead of checking in an ambiguous name", async () => {
    store.bookings.push({
      ...store.getBookingById("BK-801"),
      id: "BK-806",
      studentId: "12208046",
      bookingRef: "COU-26-806",
      seatNumber: "C2",
    });

    const { response, body } = await postManualCheckIn("Rony Ahmed");
    assert.equal(response.status, 409);
    assert.equal(body.code, "AMBIGUOUS_MATCH");
    assert.equal(body.matches.length, 2);
    assert.equal(store.getBookingById("BK-801").status, "CONFIRMED");
    assert.equal(store.getBookingById("BK-806").status, "CONFIRMED");
  });

  it("blocks no-shows and duplicate check-ins", async () => {
    store.markNoShow("BK-801");
    const noShow = await postManualCheckIn("12208019");
    assert.equal(noShow.response.status, 409);
    assert.equal(noShow.body.code, "NO_SHOW");

    store.reset();
    await postManualCheckIn("12208019");
    const duplicate = await postManualCheckIn("12208019");
    assert.equal(duplicate.response.status, 409);
    assert.equal(duplicate.body.code, "ALREADY_BOARDED");
  });
});
