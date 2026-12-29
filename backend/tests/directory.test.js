const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

const app = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');

let mongoServer;
let resident1Token;
let resident2Token;
let resident3Token;
let guardToken;
let adminToken;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());

  const r1 = await request(app).post('/api/v1/auth/register').send({
    name: 'Aarav Sharma',
    email: 'aarav.dir@visora.app',
    password: 'Visora@Strong1',
    role: 'resident',
    phone: '+91 98111 10001',
    unitNumber: 'A-101',
    block: 'Block A',
  });
  resident1Token = r1.body.token;

  const r2 = await request(app).post('/api/v1/auth/register').send({
    name: 'Diya Patel',
    email: 'diya.dir@visora.app',
    password: 'Visora@Strong1',
    role: 'resident',
    phone: '+91 98222 20002',
    unitNumber: 'A-202',
    block: 'Block A',
  });
  resident2Token = r2.body.token;

  const r3 = await request(app).post('/api/v1/auth/register').send({
    name: 'Kabir Verma',
    email: 'kabir.dir@visora.app',
    password: 'Visora@Strong1',
    role: 'resident',
    phone: '+91 98333 30003',
    unitNumber: 'B-303',
    block: 'Block B',
  });
  resident3Token = r3.body.token;

  const guardRes = await request(app).post('/api/v1/auth/register').send({
    name: 'Guard Dir',
    email: 'guard.dir@visora.app',
    password: 'Visora@Strong1',
    role: 'guard',
    unitNumber: 'GATE-1',
  });
  guardToken = guardRes.body.token;

  const adminRes = await request(app).post('/api/v1/auth/register').send({
    name: 'Admin Dir',
    email: 'admin.dir@visora.app',
    password: 'Visora@Strong1',
    role: 'admin',
  });
  adminToken = adminRes.body.token;
}, 120000);

afterAll(async () => {
  await disconnectDB();
  if (mongoServer) {
    await mongoServer.stop();
  }
}, 30000);

describe('Secure Neighbourhood Resident Directory Tests', () => {
  it('blocks unauthenticated (401) and unauthorized guard (403) access', async () => {
    const unauth = await request(app).get('/api/v1/users/directory');
    expect(unauth.statusCode).toBe(401);

    const guardAccess = await request(app)
      .get('/api/v1/users/directory')
      .set('Authorization', `Bearer ${guardToken}`);
    expect(guardAccess.statusCode).toBe(403);
  });

  it('protects private phone/email by default and reveals only opted-in fields', async () => {
    // Resident 1 opts in to showPhone only
    await request(app)
      .patch('/api/v1/users/directory/privacy')
      .set('Authorization', `Bearer ${resident1Token}`)
      .send({ showPhone: true, showEmail: false });

    // Resident 3 opts out of directory listing completely
    await request(app)
      .patch('/api/v1/users/directory/privacy')
      .set('Authorization', `Bearer ${resident3Token}`)
      .send({ listed: false });

    const res = await request(app)
      .get('/api/v1/users/directory')
      .set('Authorization', `Bearer ${resident2Token}`);

    expect(res.statusCode).toBe(200);
    // Only Resident 1 and Resident 2 should be listed (Resident 3 opted out, Guard/Admin excluded)
    expect(res.body.pagination.total).toBe(2);

    const aarav = res.body.data.find((e) => e.name === 'Aarav Sharma');
    const diya = res.body.data.find((e) => e.name === 'Diya Patel');

    expect(aarav.phone).toBe('+91 98111 10001');
    expect(aarav.email).toBeNull();
    expect(aarav.password).toBeUndefined();
    expect(aarav.emergencyContact).toBeUndefined();

    expect(diya.phone).toBeNull();
    expect(diya.email).toBeNull();
  });

  it('supports search, block filter, and pagination', async () => {
    const searchRes = await request(app)
      .get('/api/v1/users/directory?search=A-202')
      .set('Authorization', `Bearer ${resident1Token}`);
    expect(searchRes.statusCode).toBe(200);
    expect(searchRes.body.data).toHaveLength(1);
    expect(searchRes.body.data[0].name).toBe('Diya Patel');

    const page1 = await request(app)
      .get('/api/v1/users/directory?page=1&limit=1')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(page1.statusCode).toBe(200);
    expect(page1.body.data).toHaveLength(1);
    expect(page1.body.pagination.totalPages).toBe(2);
    expect(page1.body.pagination.hasNextPage).toBe(true);

    const page2 = await request(app)
      .get('/api/v1/users/directory?page=2&limit=1')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(page2.statusCode).toBe(200);
    expect(page2.body.data).toHaveLength(1);
    expect(page2.body.pagination.hasPrevPage).toBe(true);
  });

  it('rejects invalid pagination and privacy inputs with 400', async () => {
    const badPage = await request(app)
      .get('/api/v1/users/directory?page=0')
      .set('Authorization', `Bearer ${resident1Token}`);
    expect(badPage.statusCode).toBe(400);

    const badLimit = await request(app)
      .get('/api/v1/users/directory?limit=999')
      .set('Authorization', `Bearer ${resident1Token}`);
    expect(badLimit.statusCode).toBe(400);

    const badPrivacy = await request(app)
      .patch('/api/v1/users/directory/privacy')
      .set('Authorization', `Bearer ${resident1Token}`)
      .send({ showPhone: 'yes' });
    expect(badPrivacy.statusCode).toBe(400);
  });
});
