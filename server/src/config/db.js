const mongoose = require('mongoose');
const env = require('./env');

let memoryServer = null;

/**
 * Connect to MongoDB using MONGO_URI. In development, if local MongoDB is unreachable
 * and ALLOW_MEMORY_DB_FALLBACK=true, falls back to mongodb-memory-server.
 */
async function connectDB() {
  const timeoutMs = env.allowMemoryDbFallback && env.nodeEnv !== 'production' ? 3000 : 10000;

  try {
    await mongoose.connect(env.mongoUri, {
      serverSelectionTimeoutMS: timeoutMs,
    });
    console.log(`MongoDB connected: ${mongoose.connection.host}`);
    return { usingMemoryFallback: false };
  } catch (err) {
    if (!env.allowMemoryDbFallback || env.nodeEnv === 'production') {
      throw err;
    }

    console.warn(`Primary MongoDB unavailable (${err.message}). Starting in-memory MongoDB fallback...`);
    const { MongoMemoryServer } = require('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create({
      instance: { launchTimeout: 60000 },
    });
    const memUri = memoryServer.getUri();
    await mongoose.connect(memUri);
    console.log('In-memory MongoDB started for development/demo.');
    return { usingMemoryFallback: true };
  }
}

async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

module.exports = {
  connectDB,
  disconnectDB,
};
