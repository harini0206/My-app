const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

const app = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');

let mongoServer;
let resident1Token;
let resident2Token;
let guardToken;
let adminToken;
let requestId;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());

  const r1 = await request(app).post('/api/v1/auth/register').send({
    name: 'Meera Help',
    email: 'meera.hlp@visora.app',
    password: 'Visora@Strong1',
    role: 'resident',
    phone: '+91 98111 70001',
    unitNumber: 'A-101',
  });
  resident1Token = r1.body.token;

  const r2 = await request(app).post('/api/v1/auth/register').send({
    name: 'Rohan Help',
    email: 'rohan.hlp@visora.app',
    password: 'Visora@Strong1',
    role: 'resident',
    phone: '+91 98222 70002',
    unitNumber: 'B-202',
  });
  resident2Token = r2.body.token;

  const guardRes = await request(app).post('/api/v1/auth/register').send({
    name: 'Guard Help',
    email: 'guard.hlp@visora.app',
    password: 'Visora@Strong1',
    role: 'guard',
    unitNumber: 'GATE-1',
  });
  guardToken = guardRes.body.token;

  const adminRes = await request(app).post('/api/v1/auth/register').send({
    name: 'Admin Help',
    email: 'admin.hlp@visora.app',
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

describe('Community Help-Request Module Tests', () => {
  it('blocks unauthenticated (401) and guard (403) access', async () => {
    const unauth = await request(app).get('/api/v1/help-requests');
    expect(unauth.statusCode).toBe(401);

    const guardRes = await request(app)
      .get('/api/v1/help-requests')
      .set('Authorization', `Bearer ${guardToken}`);
    expect(guardRes.statusCode).toBe(403);
  });

  it('validates help request inputs', async () => {
    const shortTitle = await request(app)
      .post('/api/v1/help-requests')
      .set('Authorization', `Bearer ${resident1Token}`)
      .send({ title: 'Hi', description: 'Valid description' });
    expect(shortTitle.statusCode).toBe(400);

    const badKind = await request(app)
      .post('/api/v1/help-requests')
      .set('Authorization', `Bearer ${resident1Token}`)
      .send({ kind: 'invalid', title: 'Need Help', description: 'Need groceries picked up.' });
    expect(badKind.statusCode).toBe(400);

    const badCategory = await request(app)
      .post('/api/v1/help-requests')
      .set('Authorization', `Bearer ${resident1Token}`)
      .send({ title: 'Need Help', description: 'Need groceries picked up.', category: 'bad_cat' });
    expect(badCategory.statusCode).toBe(400);
  });

  it('creates help request, protects personal phone/email, and completes full lifecycle', async () => {
    const createRes = await request(app)
      .post('/api/v1/help-requests')
      .set('Authorization', `Bearer ${resident1Token}`)
      .send({
        kind: 'request',
        title: 'Need Ladder for Ceiling Bulb',
        description: 'Looking to borrow a 6ft step ladder for 30 minutes.',
        category: 'tools_lending',
        availability: 'Today 5 PM - 7 PM',
      });

    expect(createRes.statusCode).toBe(201);
    expect(createRes.body.data.referenceNumber).toMatch(/^HLP-[A-Z0-9]{6,}$/);
    expect(createRes.body.data.unitNumber).toBe('A-101');
    expect(createRes.body.data.createdBy.email).toBeUndefined();
    expect(createRes.body.data.createdBy.phone).toBeUndefined();
    requestId = createRes.body.data._id;

    // Resident 2 responds -> moves status to in_progress
    const respondRes = await request(app)
      .post(`/api/v1/help-requests/${requestId}/respond`)
      .set('Authorization', `Bearer ${resident2Token}`)
      .send({ message: 'I have a 6ft ladder in B-202, happy to lend!' });

    expect(respondRes.statusCode).toBe(200);
    expect(respondRes.body.data.status).toBe('in_progress');
    expect(respondRes.body.data.responses).toHaveLength(1);

    // Resident 2 cannot mark Resident 1's request as completed (403)
    const nonOwnerClose = await request(app)
      .patch(`/api/v1/help-requests/${requestId}/status`)
      .set('Authorization', `Bearer ${resident2Token}`)
      .send({ status: 'completed' });
    expect(nonOwnerClose.statusCode).toBe(403);

    // Owner (Resident 1) marks request completed
    const completeRes = await request(app)
      .patch(`/api/v1/help-requests/${requestId}/status`)
      .set('Authorization', `Bearer ${resident1Token}`)
      .send({ status: 'completed' });
    expect(completeRes.statusCode).toBe(200);
    expect(completeRes.body.data.status).toBe('completed');

    // Responding to a completed request is rejected with 400
    const lateRespond = await request(app)
      .post(`/api/v1/help-requests/${requestId}/respond`)
      .set('Authorization', `Bearer ${resident2Token}`)
      .send({ message: 'Still need it?' });
    expect(lateRespond.statusCode).toBe(400);

    // Admin can also view and filter help requests
    const adminList = await request(app)
      .get('/api/v1/help-requests?status=completed')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminList.statusCode).toBe(200);
    expect(adminList.body.data).toHaveLength(1);
  });
});
