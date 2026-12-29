const { validateProductionEnv } = require('../src/config/env');
const env = require('../src/config/env');
const { connectDB } = require('../src/config/db');
const { verifyEmailTransport, setEmailTransport } = require('../src/services/emailService');

describe('Production Configuration & Guards', () => {
  const originalEnv = { ...process.env };
  const originalConfig = {
    nodeEnv: env.nodeEnv,
    useInMemoryDb: env.useInMemoryDb,
  };

  afterEach(() => {
    process.env = { ...originalEnv };
    env.nodeEnv = originalConfig.nodeEnv;
    env.useInMemoryDb = originalConfig.useInMemoryDb;
    setEmailTransport(null);
  });

  test('validateProductionEnv rejects USE_IN_MEMORY_DB=true in production', () => {
    env.nodeEnv = 'production';
    env.useInMemoryDb = true;
    expect(() => validateProductionEnv()).toThrow(/USE_IN_MEMORY_DB/);
  });

  test('validateProductionEnv rejects weak JWT_SECRET and wildcard CORS in production', () => {
    env.nodeEnv = 'production';
    env.useInMemoryDb = false;
    process.env.MONGODB_URI = 'mongodb://localhost:27017/visora';
    process.env.JWT_SECRET = 'short';
    process.env.CORS_ORIGIN = 'https://admin.visora.app';
    expect(() => validateProductionEnv()).toThrow(/JWT_SECRET/);

    process.env.JWT_SECRET = 'a_very_strong_random_production_secret_key_64_chars_long_12345';
    process.env.CORS_ORIGIN = '*';
    expect(() => validateProductionEnv()).toThrow(/CORS_ORIGIN/);

    process.env.CORS_ORIGIN = 'https://admin.visora.app';
    expect(() => validateProductionEnv()).not.toThrow();
  });

  test('connectDB refuses in-memory MongoDB in production', async () => {
    env.nodeEnv = 'production';
    env.useInMemoryDb = true;
    await expect(connectDB()).rejects.toThrow(/In-memory MongoDB cannot be used in production/);
  });

  test('verifyEmailTransport fails when SMTP_HOST is missing and succeeds with mock transport', async () => {
    await expect(verifyEmailTransport()).rejects.toThrow(/SMTP_HOST is missing/);

    setEmailTransport({ verify: async () => true });
    await expect(verifyEmailTransport()).resolves.toBe(true);
  });
});
