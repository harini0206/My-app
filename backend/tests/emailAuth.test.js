const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

const app = require('../src/app');
const User = require('../src/models/User');
const { connectDB, disconnectDB } = require('../src/config/db');
const { setEmailTransport } = require('../src/services/emailService');
const { createSingleUseToken } = require('../src/utils/tokens');

let mongoServer;
const sentMessages = [];
let shouldFailDelivery = false;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());

  setEmailTransport({
    async sendMail(mail) {
      if (shouldFailDelivery) {
        throw new Error('SMTP connection refused');
      }
      sentMessages.push(mail);
      return { accepted: [mail.to], rejected: [], messageId: 'test-msg-id' };
    },
  });
}, 120000);

afterAll(async () => {
  setEmailTransport(null);
  await disconnectDB();
  if (mongoServer) {
    await mongoServer.stop();
  }
}, 30000);

beforeEach(() => {
  sentMessages.length = 0;
  shouldFailDelivery = false;
});

function extractToken(text, paramName = 'token') {
  const match = text.match(new RegExp(`${paramName}=([a-f0-9]+)`));
  return match ? match[1] : null;
}

describe('Email Verification, Forgot Password & Reset Workflows', () => {
  it('honestly reports emailSent=false when registration email delivery fails', async () => {
    shouldFailDelivery = true;
    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'Delivery Fail User',
      email: 'fail@visora.app',
      password: 'Visora@Strong1',
    });

    expect(res.statusCode).toBe(201);
    expect(res.body.emailSent).toBe(false);
    expect(res.body.message).toMatch(/could not be delivered/i);
    expect(sentMessages).toHaveLength(0);
  });

  it('enforces resend cooldown and honest 502 error on resend delivery failure', async () => {
    shouldFailDelivery = true;
    const failRes = await request(app)
      .post('/api/v1/auth/resend-verification')
      .send({ email: 'fail@visora.app' });
    expect(failRes.statusCode).toBe(502);
    expect(failRes.body.message).toMatch(/Unable to deliver/i);

    shouldFailDelivery = false;
    const okRes = await request(app)
      .post('/api/v1/auth/resend-verification')
      .send({ email: 'fail@visora.app' });
    expect(okRes.statusCode).toBe(200);
    expect(sentMessages).toHaveLength(1);

    const cooldownRes = await request(app)
      .post('/api/v1/auth/resend-verification')
      .send({ email: 'fail@visora.app' });
    expect(cooldownRes.statusCode).toBe(429);
  });

  it('verifies email with single-use token and rejects invalid, expired, or reused tokens', async () => {
    const regRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Verify User',
      email: 'verify@visora.app',
      password: 'Visora@Strong1',
    });
    expect(regRes.statusCode).toBe(201);
    expect(regRes.body.emailSent).toBe(true);
    expect(sentMessages).toHaveLength(1);

    const verifyToken = extractToken(sentMessages[0].text);
    expect(verifyToken).toBeTruthy();

    // Invalid token
    const invalidRes = await request(app)
      .post('/api/v1/auth/verify-email')
      .send({ token: 'invalid-token-value' });
    expect(invalidRes.statusCode).toBe(400);

    // Valid token
    const validRes = await request(app)
      .post('/api/v1/auth/verify-email')
      .send({ token: verifyToken });
    expect(validRes.statusCode).toBe(200);

    const user = await User.findOne({ email: 'verify@visora.app' });
    expect(user.isEmailVerified).toBe(true);

    // Reused token must fail
    const reuseRes = await request(app)
      .post('/api/v1/auth/verify-email')
      .send({ token: verifyToken });
    expect(reuseRes.statusCode).toBe(400);

    // Expired token must fail
    const { rawToken: expRaw, tokenHash: expHash } = createSingleUseToken();
    user.emailVerificationTokenHash = expHash;
    user.emailVerificationExpires = new Date(Date.now() - 60000);
    await user.save();

    const expiredRes = await request(app)
      .get(`/api/v1/auth/verify-email?token=${expRaw}`);
    expect(expiredRes.statusCode).toBe(400);
  });

  it('returns generic 200 for unknown email on forgot-password without sending email', async () => {
    const res = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'nonexistent@visora.app' });

    expect(res.statusCode).toBe(200);
    expect(res.body.message).toMatch(/If an account with that email exists/i);
    expect(sentMessages).toHaveLength(0);
  });

  it('returns 502 when password reset email delivery fails', async () => {
    shouldFailDelivery = true;
    const res = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'verify@visora.app' });

    expect(res.statusCode).toBe(502);
    expect(res.body.message).toMatch(/Unable to deliver password reset email/i);
  });

  it('completes secure password reset, enforces cooldown, invalidates old JWT, and blocks reuse', async () => {
    // Sign in first to obtain an active JWT
    const loginBefore = await request(app).post('/api/v1/auth/login').send({
      email: 'verify@visora.app',
      password: 'Visora@Strong1',
    });
    expect(loginBefore.statusCode).toBe(200);
    const oldJwt = loginBefore.body.token;

    // Request password reset
    const forgotRes = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'verify@visora.app' });
    expect(forgotRes.statusCode).toBe(200);
    expect(sentMessages).toHaveLength(1);

    // Immediate resend triggers 429 cooldown
    const cooldownRes = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'verify@visora.app' });
    expect(cooldownRes.statusCode).toBe(429);

    const resetToken = extractToken(sentMessages[0].text);
    expect(resetToken).toBeTruthy();

    // Weak password rejected
    const weakRes = await request(app).post('/api/v1/auth/reset-password').send({
      token: resetToken,
      password: 'weak',
    });
    expect(weakRes.statusCode).toBe(400);

    // Valid reset succeeds
    const resetRes = await request(app).post('/api/v1/auth/reset-password').send({
      token: resetToken,
      password: 'Visora@NewPass2',
    });
    expect(resetRes.statusCode).toBe(200);

    // Reusing same reset token fails
    const reuseRes = await request(app).post('/api/v1/auth/reset-password').send({
      token: resetToken,
      password: 'Visora@NewPass3',
    });
    expect(reuseRes.statusCode).toBe(400);

    // Old JWT is invalidated
    const oldSessionRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${oldJwt}`);
    expect(oldSessionRes.statusCode).toBe(401);

    // Old password fails, new password succeeds
    const oldPwdRes = await request(app).post('/api/v1/auth/login').send({
      email: 'verify@visora.app',
      password: 'Visora@Strong1',
    });
    expect(oldPwdRes.statusCode).toBe(401);

    const newPwdRes = await request(app).post('/api/v1/auth/login').send({
      email: 'verify@visora.app',
      password: 'Visora@NewPass2',
    });
    expect(newPwdRes.statusCode).toBe(200);
  });
});
