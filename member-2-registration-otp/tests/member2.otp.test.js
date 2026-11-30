import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, beforeEach, describe, it } from 'node:test';
import { createApp } from '../../server/src/app.js';
import { connectDatabase, disconnectDatabase } from '../../server/src/config/db.js';
import { createMongoStore } from '../../server/src/data/mongoStore.js';

describe('Member 2 — MongoDB Registration & Email OTP Verification (FR-G1-02)', () => {
  let server;
  let baseUrl;
  let store;
  let fakeNow;
  let capturedOtp;

  before(async () => {
    await connectDatabase({ testMode: true });
    store = createMongoStore();
    fakeNow = 1_700_000_000_000;
    const app = createApp({
      store,
      otpOptions: {
        nowFn: () => fakeNow,
        expirySeconds: 300,
        resendCooldownSeconds: 60,
        maxRequestsPerWindow: 3,
        rateWindowSeconds: 900,
        maxAttempts: 3,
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
    fakeNow = 1_700_000_000_000;
    capturedOtp = null;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await disconnectDatabase();
  });

  async function post(path, body) {
    const res = await fetch(`${baseUrl}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return { status: res.status, json: await res.json() };
  }

  it('registers a Rider with @stud.cou.ac.bd and optional emergency contact, verifies OTP, and dismisses Welcome Notice', async () => {
    const reg = await post('/api/auth/register', {
      fullName: 'Nadia Islam',
      studentId: '12208077',
      department: 'Economics',
      username: 'nadia.cou',
      email: 'nadia@stud.cou.ac.bd',
      phone: '01711000005',
      emergencyContact: '',
      defaultBoardingPoint: 'Tomsom Bridge',
      preferredSeatType: 'Window',
      password: 'Password@123',
    });

    assert.equal(reg.status, 201);
    assert.equal(reg.json.data.user.isVerified, false);
    assert.equal(reg.json.data.user.profile.emergencyContact, '');
    assert.match(capturedOtp, /^\d{6}$/);
    assert.equal(JSON.stringify(reg.json).includes(capturedOtp), false);

    // Duplicate email/username/studentId is rejected
    const dup = await post('/api/auth/register', {
      fullName: 'Nadia Duplicate',
      studentId: '12208077',
      username: 'nadia.cou',
      email: 'nadia@stud.cou.ac.bd',
      phone: '01711000005',
      defaultBoardingPoint: 'Tomsom Bridge',
      preferredSeatType: 'Window',
      password: 'Password@123',
    });
    assert.equal(dup.status, 409);

    const verify = await post('/api/auth/verify-otp', {
      email: 'nadia@stud.cou.ac.bd',
      otp: capturedOtp,
    });
    assert.equal(verify.status, 200);
    assert.equal(verify.json.data.user.isVerified, true);

    const persisted = await store.findUserByIdentifier('nadia@stud.cou.ac.bd');
    assert.equal(persisted.isVerified, true);

    // FR-G1-09: Sign in and acknowledge first-login welcome notice
    const loginRes = await post('/api/auth/login', {
      identifier: 'nadia@stud.cou.ac.bd',
      password: 'Password@123',
    });
    assert.equal(loginRes.status, 200);
    assert.equal(loginRes.json.data.user.hasSeenWelcomeNotice, false);

    const noticeRes = await fetch(`${baseUrl}/api/users/me/welcome-notice`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${loginRes.json.data.token}` },
    });
    const noticeJson = await noticeRes.json();
    assert.equal(noticeRes.status, 200);
    assert.equal(noticeJson.data.user.hasSeenWelcomeNotice, true);
  });

  it('enforces cooldown, attempt lockout, and expiration in MongoDB', async () => {
    await post('/api/auth/register', {
      fullName: 'Tariq Hasan',
      studentId: '12208088',
      username: 'tariq.cou',
      email: 'tariq@stud.cou.ac.bd',
      phone: '01711000008',
      defaultBoardingPoint: 'Kotbari',
      preferredSeatType: 'Aisle',
      password: 'Password@123',
    });

    const cooldown = await post('/api/auth/send-otp', { email: 'tariq@stud.cou.ac.bd' });
    assert.equal(cooldown.status, 429);
    assert.equal(cooldown.json.code, 'OTP_COOLDOWN_ACTIVE');

    const wrong = capturedOtp === '000000' ? '111111' : '000000';
    for (let i = 0; i < 3; i += 1) {
      const bad = await post('/api/auth/verify-otp', {
        email: 'tariq@stud.cou.ac.bd',
        otp: wrong,
      });
      assert.equal(bad.status, 400);
    }

    const locked = await post('/api/auth/verify-otp', {
      email: 'tariq@stud.cou.ac.bd',
      otp: capturedOtp,
    });
    assert.equal(locked.status, 429);

    fakeNow += 61 * 1000;
    await post('/api/auth/send-otp', { email: 'tariq@stud.cou.ac.bd' });
    fakeNow += 301 * 1000;
    const expired = await post('/api/auth/verify-otp', {
      email: 'tariq@stud.cou.ac.bd',
      otp: capturedOtp,
    });
    assert.equal(expired.status, 400);
    assert.equal(expired.json.code, 'OTP_EXPIRED');
  });

  it('rejects self-registration for emails not ending in @stud.cou.ac.bd', async () => {
    for (const badEmail of ['external@gmail.com', 'student@cou.ac.bd']) {
      const res = await post('/api/auth/register', {
        fullName: 'External User',
        studentId: '12208999',
        username: 'external.user',
        email: badEmail,
        phone: '01711000999',
        defaultBoardingPoint: 'Kotbari',
        preferredSeatType: 'Window',
        password: 'Password@123',
      });
      assert.equal(res.status, 400);
      assert.equal(res.json.code, 'VALIDATION_ERROR');
    }
  });
});
