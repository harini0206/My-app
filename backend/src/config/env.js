const dotenv = require('dotenv');

dotenv.config();

module.exports = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/visora',
  useInMemoryDb: process.env.USE_IN_MEMORY_DB === 'true',
  seedDemoData: process.env.SEED_DEMO_DATA !== 'false',
  jwtSecret: process.env.JWT_SECRET || 'visora_fallback_dev_secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  corsOrigin: process.env.CORS_ORIGIN || '*',
  appBaseUrl: process.env.APP_BASE_URL || 'http://localhost:5173',
  smtpHost: process.env.SMTP_HOST || '',
  smtpPort: Number(process.env.SMTP_PORT) || 587,
  smtpSecure: process.env.SMTP_SECURE === 'true',
  smtpUser: process.env.SMTP_USER || '',
  smtpPass: process.env.SMTP_PASS || '',
  emailFrom: process.env.EMAIL_FROM || 'Visora Security <no-reply@visora.app>',
};

const INSECURE_JWT_SECRETS = new Set([
  'visora_fallback_dev_secret',
  'visora_dev_super_secret_change_in_production',
]);

function validateProductionEnv() {
  if (module.exports.nodeEnv !== 'production') return;

  if (module.exports.useInMemoryDb) {
    throw new Error('USE_IN_MEMORY_DB=true is forbidden in production. Configure MONGODB_URI.');
  }
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is required in production.');
  }
  if (
    !process.env.JWT_SECRET ||
    INSECURE_JWT_SECRETS.has(process.env.JWT_SECRET) ||
    process.env.JWT_SECRET.length < 32
  ) {
    throw new Error('A strong JWT_SECRET (>= 32 characters) is required in production.');
  }
  if (!process.env.CORS_ORIGIN || process.env.CORS_ORIGIN.trim() === '*') {
    throw new Error('CORS_ORIGIN must be set to explicit origin(s) in production.');
  }
}

module.exports.validateProductionEnv = validateProductionEnv;
