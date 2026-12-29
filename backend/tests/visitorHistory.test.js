const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

const app = require('../src/app');
const VisitorLog = require('../src/models/VisitorLog');
const User = require('../src/models/User');
const { connectDB, disconnectDB } = require('../src/config/db');

let mongoServer;
let guardToken;
let residentToken;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());

  const guardReg = await request(app).post('/api/v1/auth/register').send({
    name: 'Guard History',
    email: 'guard.hist@visora.app',
    password: 'Visora@Strong1',
    role: 'guard',
    unitNumber: 'GATE-1',
  });
  guardToken = guardReg.body.token;

  const resReg = await request(app).post('/api/v1/auth/register').send({
    name: 'Resident History',
    email: 'res.hist@visora.app',
    password: 'Visora@Strong1',
    role: 'resident',
    unitNumber: 'A-101',
  });
  residentToken = resReg.body.token;

  const guardUser = await User.findOne({ email: 'guard.hist@visora.app' });
  const now = new Date();
  const twoDaysAgo = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000);
  const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
  const thirtyMinsAgo = new Date(now.getTime() - 30 * 60 * 1000);

  await VisitorLog.create([
    {
      visitorName: 'Alice Guest',
      visitorPhone: '+91 98111 00001',
      purpose: 'guest',
      unitNumber: 'A-101',
      hostName: 'Resident History',
      loggedBy: guardUser._id,
      passCode: 'HST001',
      status: 'checked_out',
      checkInAt: oneHourAgo,
      checkOutAt: thirtyMinsAgo,
      createdAt: now,
    },
    {
      visitorName: 'Bob Delivery',
      visitorPhone: '+91 98222 00002',
      purpose: 'delivery',
      unitNumber: 'A-101',
      loggedBy: guardUser._id,
      passCode: 'HST002',
      status: 'checked_in',
      checkInAt: thirtyMinsAgo,
      createdAt: now,
    },
    {
      visitorName: 'Charlie Maintenance',
      visitorPhone: '+91 98333 00003',
      purpose: 'maintenance',
      unitNumber: 'B-202',
      loggedBy: guardUser._id,
      passCode: 'HST003',
      status: 'pending',
      createdAt: twoDaysAgo,
    },
    {
      visitorName: 'Diana Cab',
      visitorPhone: '+91 98444 00004',
      purpose: 'cab',
      unitNumber: 'C-303',
      loggedBy: guardUser._id,
      passCode: 'HST004',
      status: 'denied',
      createdAt: twoDaysAgo,
    },
  ]);
}, 120000);

afterAll(async () => {
  await disconnectDB();
  if (mongoServer) {
    await mongoServer.stop();
  }
}, 30000);

describe('Visitor History Filters, Pagination, Sorting & Summaries', () => {
  it('filters accurately by visitorName, visitorPhone, unitNumber, status, and purpose', async () => {
    const byName = await request(app)
      .get('/api/v1/visitors?visitorName=Alice')
      .set('Authorization', `Bearer ${guardToken}`);
    expect(byName.statusCode).toBe(200);
    expect(byName.body.data).toHaveLength(1);
    expect(byName.body.data[0].durationMinutes).toBe(30);
    expect(byName.body.summary.avgDurationMinutes).toBe(30);

    const byPhone = await request(app)
      .get('/api/v1/visitors?visitorPhone=98222')
      .set('Authorization', `Bearer ${guardToken}`);
    expect(byPhone.statusCode).toBe(200);
    expect(byPhone.body.data[0].visitorName).toBe('Bob Delivery');

    const byUnitAndPurpose = await request(app)
      .get('/api/v1/visitors?unitNumber=B-202&purpose=maintenance')
      .set('Authorization', `Bearer ${guardToken}`);
    expect(byUnitAndPurpose.statusCode).toBe(200);
    expect(byUnitAndPurpose.body.data).toHaveLength(1);
    expect(byUnitAndPurpose.body.data[0].passCode).toBe('HST003');
  });

  it('filters by date range and computes accurate summary counts', async () => {
    const today = new Date().toISOString().slice(0, 10);
    const res = await request(app)
      .get(`/api/v1/visitors?startDate=${today}&endDate=${today}`)
      .set('Authorization', `Bearer ${guardToken}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.pagination.total).toBe(2);
    expect(res.body.summary.insideNow).toBe(1);
    expect(res.body.summary.checkedOut).toBe(1);
  });

  it('paginates and sorts results without loading extra records', async () => {
    const page1 = await request(app)
      .get('/api/v1/visitors?page=1&limit=2&sortBy=visitorName&sortOrder=asc')
      .set('Authorization', `Bearer ${guardToken}`);

    expect(page1.statusCode).toBe(200);
    expect(page1.body.data).toHaveLength(2);
    expect(page1.body.data[0].visitorName).toBe('Alice Guest');
    expect(page1.body.data[1].visitorName).toBe('Bob Delivery');
    expect(page1.body.pagination).toEqual({
      total: 4,
      page: 1,
      limit: 2,
      totalPages: 2,
      hasNextPage: true,
      hasPrevPage: false,
    });

    const page2 = await request(app)
      .get('/api/v1/visitors?page=2&limit=2&sortBy=visitorName&sortOrder=asc')
      .set('Authorization', `Bearer ${guardToken}`);

    expect(page2.statusCode).toBe(200);
    expect(page2.body.data).toHaveLength(2);
    expect(page2.body.data[0].visitorName).toBe('Charlie Maintenance');
    expect(page2.body.pagination.hasNextPage).toBe(false);
    expect(page2.body.pagination.hasPrevPage).toBe(true);
  });

  it('handles empty search results cleanly and enforces resident unit scope', async () => {
    const emptyRes = await request(app)
      .get('/api/v1/visitors?search=NonExistentVisitor999')
      .set('Authorization', `Bearer ${guardToken}`);
    expect(emptyRes.statusCode).toBe(200);
    expect(emptyRes.body.data).toHaveLength(0);
    expect(emptyRes.body.pagination.total).toBe(0);

    const residentRes = await request(app)
      .get('/api/v1/visitors')
      .set('Authorization', `Bearer ${residentToken}`);
    expect(residentRes.statusCode).toBe(200);
    expect(residentRes.body.pagination.total).toBe(2);
  });

  it('rejects invalid filters, dates, pagination, and sort parameters with 400', async () => {
    const invalidCalls = [
      '/api/v1/visitors?status=unknown_status',
      '/api/v1/visitors?purpose=unknown_purpose',
      '/api/v1/visitors?page=0',
      '/api/v1/visitors?limit=500',
      '/api/v1/visitors?sortBy=nonExistentField',
      '/api/v1/visitors?sortOrder=random',
      '/api/v1/visitors?startDate=not-a-date',
      '/api/v1/visitors?startDate=2026-12-30&endDate=2026-12-01',
    ];

    for (const url of invalidCalls) {
      const res = await request(app)
        .get(url)
        .set('Authorization', `Bearer ${guardToken}`);
      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
    }
  });
});
