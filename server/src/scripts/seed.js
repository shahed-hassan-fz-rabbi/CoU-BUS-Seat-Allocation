import 'dotenv/config';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { createMongoStore } from '../data/mongoStore.js';
import { hashPassword } from '../utils/crypto.js';

async function seed() {
  await connectDatabase();
  const store = createMongoStore();
  await store.ensureDefaultTrips();

  const existingSuperAdmin = await store.findUserByIdentifier('superadmin@cou.ac.bd');
  if (!existingSuperAdmin) {
    await store.createUser({
      couTrackerId: 'TRK-SUP-01',
      studentId: 'SUP-001',
      username: 'super.admin',
      email: 'superadmin@cou.ac.bd',
      passwordHash: hashPassword('Super@123'),
      role: 'Super Admin',
      isVerified: true,
      isSuspended: false,
      hasSeenWelcomeNotice: true,
      tokenVersion: 1,
      profile: {
        fullName: 'System Super Admin',
        department: 'ICT Cell',
        phone: '01711000000',
        defaultBoardingPoint: 'Campus Gate',
        preferredSeatType: 'Front',
        emergencyContact: '01811000000',
      },
    });
    console.log('Seeded initial Super Admin: superadmin@cou.ac.bd / Super@123');
  } else {
    console.log('Super Admin already exists in MongoDB.');
  }

  console.log('Default bus trips verified in MongoDB.');
  await disconnectDatabase();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
