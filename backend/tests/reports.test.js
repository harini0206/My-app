const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

const app = require('../src/app');
const VisitorLog = require('../src/models/VisitorLog');
const User = require('../src/models/User');
const { connectDB, disconnectDB } = require('../src/config/db');

let mongoServer;
let adminToken;
let guardToken;
let residentToken;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());

  const adminRes = await request(app).post('/api/v1/auth/register').send({
    name: 'Admin Rpt',
    email: 'admin.rpt@visora.app',
    password: 'Visora@Strong1',
    role: 'admin',
  });
  adminToken = adminRes.body.token;

  const guardRes = await request(app).post('/api/v1/auth/register').send({
    name: 'Guard Rpt',
    email: 'guard.rpt@visora.app',
    password: 'Visora@Strong1',
    role: 'guard',
    unitNumber: 'GATE-1',
  });
  guardToken = guardRes.body.token;

  const resReg = await request(app).post('/api/v1/auth/register').send({
    name: 'Resident Rpt',
    email: 'res.rpt@visora.app',
    password: 'Visora@Strong1',
    role: 'resident',
    phone: '+91 98111 88888',
    unitNumber: 'A-402',
  });
  residentToken = resReg.body.token;

  const guardUser = await User.findOne({ email: 'guard.rpt@visora.app' });
  const now = new Date();
  const sixtyMinsAgo = new Date(now.getTime() - 60 * 60 * 1000);
  const twoDaysAgo = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000);

  await VisitorLog.create([
    {
      visitorName: 'Rohan Report',
      visitorPhone: '+91 98111 99991',
      purpose: 'guest',
      unitNumber: 'A-402',
      loggedBy: guardUser._id,
      passCode: 'RPT001',
      status: 'checked_out',
      checkInAt: sixtyMinsAgo,
      checkOutAt: now,
      createdAt: now,
    },
    {
      visitorName: 'Old Visitor',
      visitorPhone: '+91 98111 99992',
      purpose: 'delivery',
      unitNumber: 'B-101',
      loggedBy: guardUser._id,
      passCode: 'RPT002',
      status: 'approved',
      createdAt: twoDaysAgo,
    },
  ]);

  await request(app)
    .post('/api/v1/incidents')
    .set('Authorization', `Bearer ${guardToken}`)
    .send({
      title: 'Gate Sensor Fault',
      description: 'Boom barrier sensor delayed by 5 seconds.',
      category: 'safety_hazard',
      severity: 'high',
    });

  await request(app)
    .post('/api/v1/complaints')
    .set('Authorization', `Bearer ${residentToken}`)
    .send({
      title: 'Corridor Cleaning Needed',
      description: '4th floor lobby needs sweeping.',
      category: 'cleanliness',
    });

  const slotRes = await request(app)
    .post('/api/v1/parking/slots')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ slotCode: 'V-50', zone: 'Visitor Bay', slotType: 'visitor' });

  await request(app)
    .post('/api/v1/parking/allocate')
    .set('Authorization', `Bearer ${guardToken}`)
    .send({
      slotId: slotRes.body.data._id,
      vehicleNumber: 'KA01RP5050',
      ownerType: 'visitor',
      unitNumber: 'A-402',
    });
}, 120000);

afterAll(async () => {
  await disconnectDB();
  if (mongoServer) {
    await mongoServer.stop();
  }
}, 30000);

describe('Dashboards, Role-Based Reports, Date Filters & Exports', () => {
  it('computes accurate role-based summary statistics and respects date filters', async () => {
    const today = new Date().toISOString().slice(0, 10);
    const adminSummary = await request(app)
      .get(`/api/v1/reports/summary?startDate=${today}&endDate=${today}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(adminSummary.statusCode).toBe(200);
    expect(adminSummary.body.data.visitors.total).toBe(1);
    expect(adminSummary.body.data.visitors.checkedOut).toBe(1);
    expect(adminSummary.body.data.visitors.avgDurationMinutes).toBe(60);
    expect(adminSummary.body.data.incidents.total).toBe(1);
    expect(adminSummary.body.data.incidents.high).toBe(1);
    expect(adminSummary.body.data.complaints.total).toBe(1);
    expect(adminSummary.body.data.parking.total).toBe(1);

    // Resident sees unit-scoped visitors/complaints/parking, and null for incidents
    const residentSummary = await request(app)
      .get('/api/v1/reports/summary')
      .set('Authorization', `Bearer ${residentToken}`);
    expect(residentSummary.statusCode).toBe(200);
    expect(residentSummary.body.data.visitors.total).toBe(1);
    expect(residentSummary.body.data.incidents).toBeNull();
    expect(residentSummary.body.data.complaints.total).toBe(1);

    // Guard sees incidents and null for complaints
    const guardSummary = await request(app)
      .get('/api/v1/reports/summary')
      .set('Authorization', `Bearer ${guardToken}`);
    expect(guardSummary.statusCode).toBe(200);
    expect(guardSummary.body.data.incidents.total).toBe(1);
    expect(guardSummary.body.data.complaints).toBeNull();
  });

  it('enforces role permissions and validates query params on export', async () => {
    const resIncidentsExport = await request(app)
      .get('/api/v1/reports/export?module=incidents&format=csv')
      .set('Authorization', `Bearer ${residentToken}`);
    expect(resIncidentsExport.statusCode).toBe(403);

    const guardComplaintsExport = await request(app)
      .get('/api/v1/reports/export?module=complaints&format=csv')
      .set('Authorization', `Bearer ${guardToken}`);
    expect(guardComplaintsExport.statusCode).toBe(403);

    const badModule = await request(app)
      .get('/api/v1/reports/export?module=unknown&format=csv')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(badModule.statusCode).toBe(400);

    const badDateRange = await request(app)
      .get('/api/v1/reports/summary?startDate=2026-12-30&endDate=2026-12-01')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(badDateRange.statusCode).toBe(400);
  });

  it('exports sanitized CSV without sensitive phone/email PII and valid PDF binary', async () => {
    const csvRes = await request(app)
      .get('/api/v1/reports/export?module=visitors&format=csv')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(csvRes.statusCode).toBe(200);
    expect(csvRes.headers['content-type']).toMatch(/text\/csv/);
    expect(csvRes.text).toContain('Visitor Name,Apartment,Purpose,Pass Code,Status,Date');
    expect(csvRes.text).toContain('Rohan Report');
    // Sensitive visitorPhone must not be leaked in summary export
    expect(csvRes.text).not.toContain('98111 99991');

    const pdfRes = await request(app)
      .get('/api/v1/reports/export?module=parking&format=pdf')
      .set('Authorization', `Bearer ${adminToken}`)
      .buffer(true)
      .parse((res, cb) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });

    expect(pdfRes.statusCode).toBe(200);
    expect(pdfRes.headers['content-type']).toMatch(/application\/pdf/);
    expect(pdfRes.body.slice(0, 5).toString('utf8')).toBe('%PDF-');
  });
});
