import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, beforeEach, describe, it } from 'node:test';
import { createApp } from '../../server/src/app.js';
import { connectDatabase, disconnectDatabase } from '../../server/src/config/db.js';
import { createMongoStore } from '../../server/src/data/mongoStore.js';
import { hashPassword } from '../../server/src/utils/crypto.js';

describe('Member 3 — MongoDB Profile, Booking History & Trust Status (FR-G1-03, FR-G1-06)', () => {
  let server;
  let baseUrl;
  let store;
  let riderToken;
  let userDoc;

  before(async () => {
    await connectDatabase({ testMode: true });
    store = createMongoStore();
    server = http.createServer(createApp({ store }));
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  beforeEach(async () => {
    await store.clearAllForTests();
    userDoc = await store.createUser({
      couTrackerId: 'TRK-12208054',
      studentId: '12208054',
      username: 'rihan.cou',
      email: 'rihan12208054@cou.ac.bd',
      passwordHash: hashPassword('Rider@123'),
      role: 'Rider',
      isVerified: true,
      profile: {
        fullName: 'Rihan Ahmed',
        department: 'CSE',
        phone: '01711000001',
        defaultBoardingPoint: 'Kandirpar',
        preferredSeatType: 'Window',
        emergencyContact: '01811000001',
      },
    });

    await store.createBooking({
      bookingId: 'BK-2026-0912',
      userId: userDoc._id,
      tripId: 'TRP-MORN-01',
      busName: 'Padma (Bus-02)',
      route: 'Kandirpar -> CoU Campus',
      boardingPoint: 'Kandirpar',
      seatNumber: 'A2',
      seatType: 'Window',
      travelDate: '2026-12-01',
      departureTime: '08:00 AM',
      status: 'Confirmed',
      isCurrent: true,
    });

    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: 'rihan12208054@cou.ac.bd',
        password: 'Rider@123',
      }),
    });
    riderToken = (await loginRes.json()).data.token;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await disconnectDatabase();
  });

  it('persists profile updates to MongoDB while rejecting invalid inputs and role tampering', async () => {
    const unauth = await fetch(`${baseUrl}/api/users/me`);
    assert.equal(unauth.status, 401);

    const badRes = await fetch(`${baseUrl}/api/users/me`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${riderToken}`,
      },
      body: JSON.stringify({
        defaultBoardingPoint: 'Invalid Stop',
        emergencyContact: '999',
      }),
    });
    assert.equal(badRes.status, 400);

    const putRes = await fetch(`${baseUrl}/api/users/me`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${riderToken}`,
      },
      body: JSON.stringify({
        defaultBoardingPoint: 'Kotbari',
        preferredSeatType: 'Front',
        emergencyContact: '01911223344',
        role: 'Super Admin',
      }),
    });
    const putJson = await putRes.json();
    assert.equal(putRes.status, 200);
    assert.equal(putJson.data.user.profile.defaultBoardingPoint, 'Kotbari');
    assert.equal(putJson.data.user.role, 'Rider');

    const reloaded = await store.findUserById(userDoc._id);
    assert.equal(reloaded.profile.defaultBoardingPoint, 'Kotbari');
  });

  it('retrieves booking history and trust status from MongoDB', async () => {
    const bookingsRes = await fetch(`${baseUrl}/api/users/me/bookings`, {
      headers: { Authorization: `Bearer ${riderToken}` },
    });
    const bookingsJson = await bookingsRes.json();
    assert.equal(bookingsRes.status, 200);
    assert.equal(bookingsJson.data.current.length, 1);

    const trustRes = await fetch(`${baseUrl}/api/users/me/trust-status`, {
      headers: { Authorization: `Bearer ${riderToken}` },
    });
    const trustJson = await trustRes.json();
    assert.equal(trustRes.status, 200);
    assert.equal(trustJson.data.trustScore, 100);
  });
});
