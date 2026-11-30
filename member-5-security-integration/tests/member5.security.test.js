import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, beforeEach, describe, it } from 'node:test';
import { createApp } from '../../server/src/app.js';
import { connectDatabase, disconnectDatabase } from '../../server/src/config/db.js';
import { createMongoStore } from '../../server/src/data/mongoStore.js';
import { hashPassword } from '../../server/src/utils/crypto.js';

describe('Member 5 — MongoDB Session Security, Access Control & Integration (FR-G1-05, FR-G1-07, FR-G1-09)', () => {
  let server;
  let baseUrl;
  let store;
  let capturedOtp;
  let riderUser;

  before(async () => {
    await connectDatabase({ testMode: true });
    store = createMongoStore();
    const app = createApp({
      store,
      otpOptions: {
        mailer: async ({ otp }) => {
          capturedOtp = otp;
        },
      },
    });
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  beforeEach(async () => {
    await store.clearAllForTests();
    capturedOtp = null;

    riderUser = await store.createUser({
      studentId: '12208054',
      username: 'rihan.cou',
      email: 'rihan12208054@cou.ac.bd',
      passwordHash: hashPassword('Rider@123'),
      role: 'Rider',
      isVerified: true,
      hasSeenWelcomeNotice: false,
      profile: {
        fullName: 'Rihan Ahmed',
        phone: '01711000001',
        emergencyContact: '01811000001',
      },
    });
    await store.createUser({
      studentId: 'CHK-201',
      username: 'checker.karim',
      email: 'karim.checker@cou.ac.bd',
      passwordHash: hashPassword('Checker@123'),
      role: 'Checker',
      isVerified: true,
      profile: {
        fullName: 'Karim Uddin',
        phone: '01711000002',
        emergencyContact: '01811000002',
      },
    });
    await store.createUser({
      studentId: 'ADM-001',
      username: 'transport.admin',
      email: 'transport.admin@cou.ac.bd',
      passwordHash: hashPassword('Admin@123'),
      role: 'Transport Admin',
      isVerified: true,
      profile: {
        fullName: 'Dr. Mahmud Hasan',
        phone: '01711000003',
        emergencyContact: '01811000003',
      },
    });
    await store.createBooking({
      bookingId: 'BK-2026-0912',
      userId: riderUser._id,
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
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await disconnectDatabase();
  });

  async function reqJson(path, { method = 'GET', token = null, body = null } = {}) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: res.status, json: await res.json() };
  }

  it('FR-G1-05: immediately revokes active sessions in MongoDB upon suspension and logout', async () => {
    const riderLogin = await reqJson('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'rihan12208054@cou.ac.bd', password: 'Rider@123' },
    });
    const riderToken = riderLogin.json.data.token;

    const okBefore = await reqJson('/api/users/me', { token: riderToken });
    assert.equal(okBefore.status, 200);

    const adminLogin = await reqJson('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'ADM-001', password: 'Admin@123' },
    });
    const suspend = await reqJson(`/api/admin/users/${riderUser._id}/suspend`, {
      method: 'POST',
      token: adminLogin.json.data.token,
      body: { reason: 'Policy violation' },
    });
    assert.equal(suspend.status, 200);

    const rejected = await reqJson('/api/users/me', { token: riderToken });
    assert.equal(rejected.status, 403);
    assert.equal(rejected.json.code, 'ACCOUNT_SUSPENDED');

    const checkerLogin = await reqJson('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'checker.karim', password: 'Checker@123' },
    });
    const checkerToken = checkerLogin.json.data.token;
    await reqJson('/api/auth/logout', { method: 'POST', token: checkerToken });
    const afterLogout = await reqJson('/api/checker/boarding-verification', {
      token: checkerToken,
    });
    assert.equal(afterLogout.status, 401);
    assert.equal(afterLogout.json.code, 'SESSION_REVOKED');
  });

  it('FR-G1-07: restricts boarding verification strictly to Checker role', async () => {
    const rider = await reqJson('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'rihan12208054@cou.ac.bd', password: 'Rider@123' },
    });
    const admin = await reqJson('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'ADM-001', password: 'Admin@123' },
    });
    const checker = await reqJson('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'checker.karim', password: 'Checker@123' },
    });

    assert.equal(
      (await reqJson('/api/checker/boarding-verification', { token: rider.json.data.token })).status,
      403
    );
    assert.equal(
      (await reqJson('/api/checker/boarding-verification', { token: admin.json.data.token })).status,
      403
    );

    const verifyTicket = await reqJson('/api/checker/boarding-verification', {
      method: 'POST',
      token: checker.json.data.token,
      body: { bookingId: 'BK-2026-0912' },
    });
    assert.equal(verifyTicket.status, 200);
    assert.equal(verifyTicket.json.data.booking.boarded, true);
  });

  it('FR-G1-09: end-to-end registration -> OTP verify -> login -> welcome notice in MongoDB', async () => {
    const reg = await reqJson('/api/auth/register', {
      method: 'POST',
      body: {
        fullName: 'First Time User',
        studentId: '12208090',
        username: 'first.user',
        email: 'firstuser@stud.cou.ac.bd',
        phone: '01711000090',
        defaultBoardingPoint: 'Kandirpar',
        preferredSeatType: 'Window',
        password: 'Password@123',
      },
    });
    assert.equal(reg.status, 201);

    const verify = await reqJson('/api/auth/verify-otp', {
      method: 'POST',
      body: { email: 'firstuser@stud.cou.ac.bd', otp: capturedOtp },
    });
    assert.equal(verify.status, 200);

    const login = await reqJson('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'firstuser@stud.cou.ac.bd', password: 'Password@123' },
    });
    assert.equal(login.status, 200);
    assert.equal(login.json.data.user.hasSeenWelcomeNotice, false);

    const ack = await reqJson('/api/users/me/welcome-notice', {
      method: 'PATCH',
      token: login.json.data.token,
    });
    assert.equal(ack.status, 200);
    assert.equal(ack.json.data.user.hasSeenWelcomeNotice, true);
  });
});
