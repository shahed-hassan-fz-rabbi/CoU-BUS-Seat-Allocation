import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, beforeEach, describe, it } from 'node:test';
import { createApp } from '../../server/src/app.js';
import { connectDatabase, disconnectDatabase } from '../../server/src/config/db.js';
import { createMongoStore } from '../../server/src/data/mongoStore.js';
import { hashPassword } from '../../server/src/utils/crypto.js';

describe('Member 4 — MongoDB Admin Role Management & Checker Assignments (FR-G1-04, FR-G1-08)', () => {
  let server;
  let baseUrl;
  let store;
  let riderUser;
  let checkerUser;
  let transportAdminUser;
  let riderToken;
  let transportAdminToken;
  let superAdminToken;

  async function loginAs(identifier, password) {
    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, password }),
    });
    return (await res.json()).data.token;
  }

  before(async () => {
    await connectDatabase({ testMode: true });
    store = createMongoStore();
    server = http.createServer(createApp({ store }));
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  beforeEach(async () => {
    await store.clearAllForTests();
    riderUser = await store.createUser({
      studentId: '12208054',
      username: 'rihan.cou',
      email: 'rihan12208054@cou.ac.bd',
      passwordHash: hashPassword('Rider@123'),
      role: 'Rider',
      isVerified: true,
      profile: {
        fullName: 'Rihan Ahmed',
        phone: '01711000001',
        emergencyContact: '01811000001',
      },
    });
    checkerUser = await store.createUser({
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
    transportAdminUser = await store.createUser({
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
    await store.createUser({
      studentId: 'SUP-001',
      username: 'super.admin',
      email: 'superadmin@cou.ac.bd',
      passwordHash: hashPassword('Super@123'),
      role: 'Super Admin',
      isVerified: true,
      profile: {
        fullName: 'System Super Admin',
        phone: '01711000000',
        emergencyContact: '01811000000',
      },
    });

    riderToken = await loginAs('rihan12208054@cou.ac.bd', 'Rider@123');
    transportAdminToken = await loginAs('ADM-001', 'Admin@123');
    superAdminToken = await loginAs('SUP-001', 'Super@123');
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await disconnectDatabase();
  });

  it('persists role updates and audit logs in MongoDB while enforcing Super Admin boundaries', async () => {
    const riderRes = await fetch(`${baseUrl}/api/admin/users`, {
      headers: { Authorization: `Bearer ${riderToken}` },
    });
    assert.equal(riderRes.status, 403);

    const escalateRes = await fetch(
      `${baseUrl}/api/admin/users/${riderUser._id}/role`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${transportAdminToken}`,
        },
        body: JSON.stringify({ role: 'Super Admin' }),
      }
    );
    assert.equal(escalateRes.status, 403);

    const promoteRes = await fetch(
      `${baseUrl}/api/admin/users/${riderUser._id}/role`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${transportAdminToken}`,
        },
        body: JSON.stringify({ role: 'Checker' }),
      }
    );
    const promoteJson = await promoteRes.json();
    assert.equal(promoteRes.status, 200);
    assert.equal(promoteJson.data.auditLog.action, 'ROLE_UPDATED');

    const superPromote = await fetch(
      `${baseUrl}/api/admin/users/${transportAdminUser._id}/role`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${superAdminToken}`,
        },
        body: JSON.stringify({ role: 'Super Admin' }),
      }
    );
    assert.equal(superPromote.status, 200);
  });

  it('assigns Checker accounts to multiple trips in MongoDB and rejects non-Checkers', async () => {
    const invalidRes = await fetch(`${baseUrl}/api/admin/checker-assignments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${transportAdminToken}`,
      },
      body: JSON.stringify({
        checkerId: String(riderUser._id),
        tripIds: ['TRP-MORN-01'],
        assignedDate: '2026-12-03',
      }),
    });
    assert.equal(invalidRes.status, 400);

    const okRes = await fetch(`${baseUrl}/api/admin/checker-assignments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${transportAdminToken}`,
      },
      body: JSON.stringify({
        checkerId: String(checkerUser._id),
        tripIds: ['TRP-MORN-02', 'TRP-AFT-03'],
        assignedDate: '2026-12-03',
      }),
    });
    const okJson = await okRes.json();
    assert.equal(okRes.status, 201);
    assert.equal(okJson.data.assignments.length, 2);
  });

  it('allows Super Admin to create pre-verified Checker/Admin accounts and blocks Transport Admin', async () => {
    const forbidden = await fetch(`${baseUrl}/api/admin/users`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${transportAdminToken}`,
      },
      body: JSON.stringify({
        fullName: 'Unauthorized Staff',
        studentId: 'CHK-500',
        username: 'unauth.chk',
        email: 'unauth@cou.ac.bd',
        phone: '01711000500',
        emergencyContact: '01811000500',
        role: 'Checker',
        password: 'Password@123',
      }),
    });
    assert.equal(forbidden.status, 403);

    const created = await fetch(`${baseUrl}/api/admin/users`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superAdminToken}`,
      },
      body: JSON.stringify({
        fullName: 'New Checker Staff',
        studentId: 'CHK-301',
        department: 'Transport Staff',
        username: 'checker.salim',
        email: 'salim.checker@cou.ac.bd',
        phone: '01711000301',
        emergencyContact: '01811000301',
        role: 'Checker',
        password: 'Checker@2026',
      }),
    });
    const createdJson = await created.json();
    assert.equal(created.status, 201);
    assert.equal(createdJson.data.user.role, 'Checker');
    assert.equal(createdJson.data.user.isVerified, true);

    // Created staff user can immediately log in using Super Admin's assigned credentials
    const staffLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: 'salim.checker@cou.ac.bd',
        password: 'Checker@2026',
      }),
    });
    const loginJson = await staffLogin.json();
    assert.equal(staffLogin.status, 200);
    assert.equal(loginJson.data.redirectTo, '/checker');
  });
});
