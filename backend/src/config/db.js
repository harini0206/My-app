const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const env = require('./env');

let memoryServer = null;

/**
 * Connect to MongoDB using either the configured URI or an in-memory server.
 */
async function connectDB(overrideUri) {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  let uri = overrideUri || env.mongodbUri;

  if (!overrideUri && env.useInMemoryDb) {
    if (env.nodeEnv === 'production') {
      throw new Error('[DB] In-memory MongoDB cannot be used in production');
    }
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri();
    console.log('[DB] Started in-memory MongoDB instance');
  }

  mongoose.connection.removeAllListeners('error');
  mongoose.connection.removeAllListeners('disconnected');
  mongoose.connection.removeAllListeners('reconnected');

  mongoose.connection.on('error', (err) => {
    console.error('[DB] MongoDB connection error:', err.message);
  });
  mongoose.connection.on('disconnected', () => {
    console.warn('[DB] MongoDB disconnected');
  });
  mongoose.connection.on('reconnected', () => {
    console.log('[DB] MongoDB reconnected');
  });

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 5000,
    socketTimeoutMS: 45000,
    autoIndex: true,
  });
  console.log(`[DB] Connected to MongoDB (${mongoose.connection.name})`);
  return mongoose.connection;
}

/**
 * Gracefully close Mongoose and stop any in-memory MongoDB instance.
 */
async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

module.exports = { connectDB, disconnectDB };
