import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, beforeEach, describe, it } from 'node:test';
import { createApp } from '../../server/src/app.js';
import { connectDatabase, disconnectDatabase } from '../../server/src/config/db.js';
import { createMongoStore } from '../../server/src/data/mongoStore.js';
import { hashPassword, verifyToken } from '../../server/src/utils/crypto.js';

describe('Member 1 — MongoDB Login & Authentication (FR-G1-01)', () => {
  let server;
  let baseUrl;
  let store;

  before(async () => {
    await connectDatabase({ testMode: true });
    store = createMongoStore();
    server = http.createServer(createApp({ store }));
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  beforeEach(async () => {
    await store.clearAllForTests();
    await store.createUser({
      couTrackerId: 'TRK-12208054',
      studentId: '12208054',
      username: 'rihan.cou',
      email: 'rihan12208054@cou.ac.bd',
      passwordHash: hashPassword('Rider@123'),
      role: 'Rider',
      isVerified: true,
      isSuspended: false,
      profile: {
        fullName: 'Rihan Ahmed',
        department: 'CSE',
        phone: '01711000001',
        defaultBoardingPoint: 'Kandirpar',
        preferredSeatType: 'Window',
        emergencyContact: '01811000001',
      },
    });
    await store.createUser({
      couTrackerId: 'TRK-CHK-201',
      studentId: 'CHK-201',
      username: 'checker.karim',
      email: 'karim.checker@cou.ac.bd',
      passwordHash: hashPassword('Checker@123'),
      role: 'Checker',
      isVerified: true,
      isSuspended: false,
      profile: {
        fullName: 'Karim Uddin',
        phone: '01711000002',
        defaultBoardingPoint: 'Campus Gate',
        preferredSeatType: 'Front',
        emergencyContact: '01811000002',
      },
    });
    await store.createUser({
      couTrackerId: 'TRK-SUS-09',
      studentId: '12208099',
      username: 'suspended.rider',
      email: 'suspended@cou.ac.bd',
      passwordHash: hashPassword('Rider@123'),
      role: 'Rider',
      isVerified: true,
      isSuspended: true,
      profile: {
        fullName: 'Suspended Rider',
        phone: '01711000004',
        defaultBoardingPoint: 'Kotbari',
        preferredSeatType: 'Aisle',
        emergencyContact: '01811000004',
      },
    });
    await store.createUser({
      couTrackerId: 'TRK-NEW-05',
      studentId: '12208077',
      username: 'new.rider',
      email: 'newrider@cou.ac.bd',
      passwordHash: hashPassword('Rider@123'),
      role: 'Rider',
      isVerified: false,
      isSuspended: false,
      profile: {
        fullName: 'Unverified Rider',
        phone: '01711000005',
        defaultBoardingPoint: 'Tomsom Bridge',
        preferredSeatType: 'Window',
        emergencyContact: '01811000005',
      },
    });
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await disconnectDatabase();
  });

  async function login(body) {
    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return { status: res.status, json: await res.json() };
  }

  it('authenticates Rider from MongoDB via email and issues tokenVersion JWT', async () => {
    const { status, json } = await login({
      identifier: 'rihan12208054@cou.ac.bd',
      password: 'Rider@123',
    });
    assert.equal(status, 200);
    assert.equal(json.data.redirectTo, '/profile');
    assert.equal(json.data.user.passwordHash, undefined);
    const decoded = verifyToken(json.data.token);
    assert.ok(decoded.userId);
    assert.equal(decoded.tokenVersion, 1);
  });

  it('authenticates Checker via username and rejects invalid, suspended, or unverified accounts', async () => {
    const checker = await login({ identifier: 'checker.karim', password: 'Checker@123' });
    assert.equal(checker.status, 200);
    assert.equal(checker.json.data.redirectTo, '/checker');

    const bad = await login({ identifier: 'rihan12208054@cou.ac.bd', password: 'WrongPassword' });
    assert.equal(bad.status, 401);

    const suspended = await login({ identifier: 'suspended@cou.ac.bd', password: 'Rider@123' });
    assert.equal(suspended.status, 403);
    assert.equal(suspended.json.code, 'ACCOUNT_SUSPENDED');

    const unverified = await login({ identifier: 'newrider@cou.ac.bd', password: 'Rider@123' });
    assert.equal(unverified.status, 403);
    assert.equal(unverified.json.code, 'OTP_VERIFICATION_REQUIRED');
  });
});
