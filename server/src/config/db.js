import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';

let embeddedServer = null;

/**
 * Connects Mongoose to MONGO_URI (Atlas / Local MongoDB).
 * If local mongod is unavailable and USE_EMBEDDED_MONGO=true (or testMode=true),
 * starts a real local mongod via mongodb-memory-server.
 */
export async function connectDatabase({
  mongoUri = process.env.MONGO_URI,
  useEmbeddedFallback = process.env.USE_EMBEDDED_MONGO === 'true',
  testMode = false,
} = {}) {
  if (mongoose.connection.readyState === 1) {
    return { uri: mongoUri, embedded: Boolean(embeddedServer) };
  }

  if (testMode) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    embeddedServer = await MongoMemoryServer.create();
    const uri = embeddedServer.getUri();
    await mongoose.connect(uri);
    return { uri, embedded: true };
  }

  if (mongoUri) {
    try {
      await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 4000 });
      return { uri: mongoUri, embedded: false };
    } catch (err) {
      if (!useEmbeddedFallback) {
        throw err;
      }
      console.warn(
        `[MongoDB] Could not reach ${mongoUri} (${err.message}). Starting embedded persistent MongoDB...`
      );
    }
  }

  if (useEmbeddedFallback) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const dbPath = path.resolve(process.cwd(), 'server', '.mongodb-data');
    const fallbackPath = fs.existsSync(path.resolve(process.cwd(), 'src'))
      ? path.resolve(process.cwd(), '.mongodb-data')
      : dbPath;
    fs.mkdirSync(fallbackPath, { recursive: true });

    embeddedServer = await MongoMemoryServer.create({
      instance: {
        dbPath: fallbackPath,
        storageEngine: 'wiredTiger',
      },
    });
    const uri = embeddedServer.getUri('cou_bus_seat_allocation');
    await mongoose.connect(uri);
    return { uri, embedded: true, dbPath: fallbackPath };
  }

  throw new Error(
    'MONGO_URI is not configured and USE_EMBEDDED_MONGO is disabled.'
  );
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (embeddedServer) {
    await embeddedServer.stop();
    embeddedServer = null;
  }
}
