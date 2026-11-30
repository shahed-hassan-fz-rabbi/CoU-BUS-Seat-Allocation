import 'dotenv/config';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { createMongoStore } from './data/mongoStore.js';

const PORT = Number(process.env.PORT || 5000);

async function start() {
  const dbInfo = await connectDatabase();
  const store = createMongoStore();
  await store.ensureDefaultTrips();

  const app = createApp({ store });
  const safeUri = dbInfo.uri
    ? dbInfo.uri.replace(/\/\/([^:]+):([^@]+)@/, '//$1:***@')
    : 'unknown';
  const server = app.listen(PORT, () => {
    console.log(
      `CoU Bus Seat Allocation Server running on http://localhost:${PORT} (MongoDB: ${
        dbInfo.embedded ? 'embedded WiredTiger' : safeUri
      })`
    );
  });

  async function shutdown() {
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  }

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
