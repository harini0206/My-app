const request = require('supertest');
const jwt = require('jsonwebtoken');
const { MongoMemoryServer } = require('mongodb-memory-server');

const app = require('../src/app');
const env = require('../src/config/env');
const User = require('../src/models/User');
const { connectDB, disconnectDB } = require('../src/config/db');

let mongoServer;
let residentToken;
let residentUserId;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());
}, 120000);

afterAll(async () => {
  await disconnectDB();
  if (mongoServer) {
    await mongoServer.stop();
  }
}, 30000);

describe('Visora Auth & Session Security Tests', () => {
  it('rejects registration with empty fields', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      name: '',
      email: '',
      password: '',
    });
    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('rejects registration with invalid email format', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'Test User',
      email: 'not-an-email',
      password: 'StrongPassword@1',
    });
    expect(res.statusCode).toBe(400);
    expect(res.body.message).toMatch(/valid email/i);
  });

  it('enforces strong password rules', async () => {
    const weakPasswords = ['short1!', 'alllowercase1!', 'ALLUPPERCASE1!', 'NoDigitsHere!', 'NoSpecial123'];
    for (const pwd of weakPasswords) {
      const res = await request(app).post('/api/v1/auth/register').send({
        name: 'Test User',
        email: 'weak@visora.app',
        password: pwd,
      });
      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
    }
  });

  it('registers a valid resident and hashes the password', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'Ananya Rao',
      email: 'ananya@visora.app',
      password: 'Visora@Strong1',
      role: 'resident',
      unitNumber: 'C-201',
    });
    expect(res.statusCode).toBe(201);
    expect(res.body.token).toBeTruthy();
    residentToken = res.body.token;
    residentUserId = res.body.user.id;

    const dbUser = await User.findById(residentUserId).select('+password');
    expect(dbUser.password).not.toBe('Visora@Strong1');
    expect(dbUser.password.startsWith('$2')).toBe(true);
  });

  it('prevents duplicate email registration with 409 Conflict', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'Duplicate User',
      email: 'ANANYA@visora.app',
      password: 'Visora@Strong1',
    });
    expect(res.statusCode).toBe(409);
    expect(res.body.message).toMatch(/already exists/i);
  });

  it('rejects login with empty fields, invalid email, or wrong password', async () => {
    const emptyRes = await request(app).post('/api/v1/auth/login').send({ email: '', password: '' });
    expect(emptyRes.statusCode).toBe(400);

    const wrongPwd = await request(app).post('/api/v1/auth/login').send({
      email: 'ananya@visora.app',
      password: 'WrongPassword@1',
    });
    expect(wrongPwd.statusCode).toBe(401);

    const unknownUser = await request(app).post('/api/v1/auth/login').send({
      email: 'nobody@visora.app',
      password: 'Visora@Strong1',
    });
    expect(unknownUser.statusCode).toBe(401);
  });

  it('blocks unauthorized role access with 403 and missing token with 401', async () => {
    const noToken = await request(app).get('/api/v1/auth/me');
    expect(noToken.statusCode).toBe(401);

    const residentAdminRoute = await request(app)
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${residentToken}`);
    expect(residentAdminRoute.statusCode).toBe(403);

    const residentGuardRoute = await request(app)
      .post('/api/v1/visitors/verify-pass')
      .set('Authorization', `Bearer ${residentToken}`)
      .send({ passCode: 'ABC123' });
    expect(residentGuardRoute.statusCode).toBe(403);
  });

  it('rejects expired JWT sessions with 401', async () => {
    const expiredToken = jwt.sign(
      { id: residentUserId, role: 'resident', tv: 0 },
      env.jwtSecret,
      { expiresIn: -10 }
    );

    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${expiredToken}`);
    expect(res.statusCode).toBe(401);
  });

  it('invalidates active JWT on logout', async () => {
    const beforeLogout = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${residentToken}`);
    expect(beforeLogout.statusCode).toBe(200);

    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${residentToken}`);
    expect(logoutRes.statusCode).toBe(200);

    const afterLogout = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${residentToken}`);
    expect(afterLogout.statusCode).toBe(401);
  });
});
