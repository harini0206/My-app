const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

const app = require('../src/app');
const VisitorLog = require('../src/models/VisitorLog');
const Complaint = require('../src/models/Complaint');
const { connectDB, disconnectDB } = require('../src/config/db');

let mongoServer;
let residentToken;
let guardToken;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());

  const resReg = await request(app).post('/api/v1/auth/register').send({
    name: 'Resident Sync',
    email: 'res.sync@visora.app',
    password: 'Visora@Strong1',
    role: 'resident',
    unitNumber: 'A-402',
  });
  residentToken = resReg.body.token;

  const guardReg = await request(app).post('/api/v1/auth/register').send({
    name: 'Guard Sync',
    email: 'guard.sync@visora.app',
    password: 'Visora@Strong1',
    role: 'guard',
    unitNumber: 'GATE-1',
  });
  guardToken = guardReg.body.token;
}, 120000);

afterAll(async () => {
  await disconnectDB();
  if (mongoServer) {
    await mongoServer.stop();
  }
}, 30000);

describe('Offline Sync Idempotency & Conflict Detection Tests', () => {
  it('prevents duplicate visitor creation when interrupted request is retried with same X-Idempotency-Key', async () => {
    const idempKey = 'offline-vis-001';
    const payload = {
      visitorName: 'Offline Guest',
      visitorPhone: '+91 98111 33333',
      purpose: 'guest',
      unitNumber: 'A-402',
    };

    const first = await request(app)
      .post('/api/v1/visitors')
      .set('Authorization', `Bearer ${residentToken}`)
      .set('X-Idempotency-Key', idempKey)
      .send(payload);
    expect(first.statusCode).toBe(201);

    const retry = await request(app)
      .post('/api/v1/visitors')
      .set('Authorization', `Bearer ${residentToken}`)
      .set('X-Idempotency-Key', idempKey)
      .send(payload);
    expect(retry.statusCode).toBe(201);
    expect(retry.body.idempotentReplay).toBe(true);
    expect(retry.body.data._id).toBe(first.body.data._id);

    const count = await VisitorLog.countDocuments({ visitorPhone: '+91 98111 33333' });
    expect(count).toBe(1);
  });

  it('prevents duplicate complaint creation on retried X-Idempotency-Key', async () => {
    const idempKey = 'offline-cmp-001';
    const payload = {
      title: 'Offline Gate Intercom Issue',
      description: 'Intercom speaker buzzing in A-402.',
      category: 'maintenance',
    };

    const first = await request(app)
      .post('/api/v1/complaints')
      .set('Authorization', `Bearer ${residentToken}`)
      .set('X-Idempotency-Key', idempKey)
      .send(payload);
    expect(first.statusCode).toBe(201);

    const retry = await request(app)
      .post('/api/v1/complaints')
      .set('Authorization', `Bearer ${residentToken}`)
      .set('X-Idempotency-Key', idempKey)
      .send(payload);
    expect(retry.statusCode).toBe(201);
    expect(retry.body.idempotentReplay).toBe(true);

    const count = await Complaint.countDocuments({ title: 'Offline Gate Intercom Issue' });
    expect(count).toBe(1);
  });

  it('detects optimistic concurrency conflict (409) when expectedUpdatedAt is stale', async () => {
    const walkIn = await request(app)
      .post('/api/v1/visitors')
      .set('Authorization', `Bearer ${guardToken}`)
      .send({
        visitorName: 'Conflict Visitor',
        visitorPhone: '+91 98111 44445',
        purpose: 'delivery',
        unitNumber: 'A-402',
      });

    const visitorId = walkIn.body.data._id;
    const staleTimestamp = new Date(Date.now() - 60000).toISOString();

    // Another device updates the visitor first
    const validUpdate = await request(app)
      .patch(`/api/v1/visitors/${visitorId}/status`)
      .set('Authorization', `Bearer ${residentToken}`)
      .send({ status: 'approved' });
    expect(validUpdate.statusCode).toBe(200);

    // Offline client syncs with stale expectedUpdatedAt -> 409 Conflict
    const conflictUpdate = await request(app)
      .patch(`/api/v1/visitors/${visitorId}/status`)
      .set('Authorization', `Bearer ${guardToken}`)
      .send({ status: 'denied', expectedUpdatedAt: staleTimestamp });
    expect(conflictUpdate.statusCode).toBe(409);
    expect(conflictUpdate.body.message).toMatch(/conflict/i);
  });
});
