const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

const app = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');

let mongoServer;
let residentAToken;
let guardToken;
let adminToken;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());

  const resA = await request(app).post('/api/v1/auth/register').send({
    name: 'Resident A',
    email: 'resa@visora.app',
    password: 'Visora@Strong1',
    role: 'resident',
    unitNumber: 'A-101',
  });
  residentAToken = resA.body.token;

  const resB = await request(app).post('/api/v1/auth/register').send({
    name: 'Resident B',
    email: 'resb@visora.app',
    password: 'Visora@Strong1',
    role: 'resident',
    unitNumber: 'B-202',
  });

  const guardRes = await request(app).post('/api/v1/auth/register').send({
    name: 'Guard One',
    email: 'guard1@visora.app',
    password: 'Visora@Strong1',
    role: 'guard',
    unitNumber: 'GATE-1',
  });
  guardToken = guardRes.body.token;

  const adminRes = await request(app).post('/api/v1/auth/register').send({
    name: 'Admin One',
    email: 'admin1@visora.app',
    password: 'Visora@Strong1',
    role: 'admin',
  });
  adminToken = adminRes.body.token;

  // Create visitor for unit A-101 (walk-in pending) and unit B-202 (approved)
  await request(app)
    .post('/api/v1/visitors')
    .set('Authorization', `Bearer ${guardToken}`)
    .send({
      visitorName: 'Parcel A',
      visitorPhone: '+91 98111 11111',
      purpose: 'delivery',
      unitNumber: 'A-101',
    });

  await request(app)
    .post('/api/v1/visitors')
    .set('Authorization', `Bearer ${resB.body.token}`)
    .send({
      visitorName: 'Guest B',
      visitorPhone: '+91 98222 22222',
      purpose: 'guest',
      unitNumber: 'B-202',
    });

  await request(app)
    .post('/api/v1/alerts')
    .set('Authorization', `Bearer ${guardToken}`)
    .send({
      title: 'Gate 2 Camera Check',
      description: 'Routine camera calibration in progress.',
      severity: 'low',
      gateLocation: 'Gate 2',
    });
}, 120000);

afterAll(async () => {
  await disconnectDB();
  if (mongoServer) {
    await mongoServer.stop();
  }
}, 30000);

describe('Role-Scoped Dashboard & Announcements API', () => {
  it('only admins can publish announcements and non-admins get 403', async () => {
    const forbidden = await request(app)
      .post('/api/v1/announcements')
      .set('Authorization', `Bearer ${residentAToken}`)
      .send({ title: 'Unauthorized', body: 'Test' });
    expect(forbidden.statusCode).toBe(403);

    const created = await request(app)
      .post('/api/v1/announcements')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Community AGM This Saturday',
        body: 'Clubhouse Hall at 5 PM.',
        category: 'event',
        pinned: true,
      });
    expect(created.statusCode).toBe(201);
    expect(created.body.data.pinned).toBe(true);
  });

  it('returns unit-scoped dashboard data for Resident', async () => {
    const res = await request(app)
      .get('/api/v1/dashboard')
      .set('Authorization', `Bearer ${residentAToken}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.role).toBe('resident');
    expect(res.body.data.stats.pendingApproval).toBe(1);
    expect(res.body.data.pendingApprovals).toHaveLength(1);
    expect(res.body.data.pendingApprovals[0].visitorName).toBe('Parcel A');
    expect(res.body.data.recentActivity).toHaveLength(1);
    expect(res.body.data.announcements).toHaveLength(1);
    expect(res.body.data.alerts).toHaveLength(1);
  });

  it('returns community-wide dashboard data for Guard and Admin', async () => {
    const guardRes = await request(app)
      .get('/api/v1/dashboard')
      .set('Authorization', `Bearer ${guardToken}`);
    expect(guardRes.statusCode).toBe(200);
    expect(guardRes.body.data.stats.todayTotal).toBe(2);
    expect(guardRes.body.data.activeVisitors).toHaveLength(1);

    const adminRes = await request(app)
      .get('/api/v1/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminRes.statusCode).toBe(200);
    expect(adminRes.body.data.recentActivity).toHaveLength(2);
    expect(adminRes.body.data.announcements).toHaveLength(1);
  });
});
