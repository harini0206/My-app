const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

const app = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');

let mongoServer;
let residentToken;
let resident2Token;
let guardToken;
let guardId;
let adminToken;
let visitorId;
let incidentId;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());

  const adminRes = await request(app).post('/api/v1/auth/register').send({
    name: 'Admin Incident',
    email: 'admin.inc@visora.app',
    password: 'Visora@Strong1',
    role: 'admin',
  });
  adminToken = adminRes.body.token;

  const guardRes = await request(app).post('/api/v1/auth/register').send({
    name: 'Guard Incident',
    email: 'guard.inc@visora.app',
    password: 'Visora@Strong1',
    role: 'guard',
    unitNumber: 'GATE-1',
  });
  guardToken = guardRes.body.token;
  guardId = guardRes.body.user.id;

  const res1 = await request(app).post('/api/v1/auth/register').send({
    name: 'Resident One',
    email: 'res1.inc@visora.app',
    password: 'Visora@Strong1',
    role: 'resident',
    unitNumber: 'A-402',
  });
  residentToken = res1.body.token;

  const res2 = await request(app).post('/api/v1/auth/register').send({
    name: 'Resident Two',
    email: 'res2.inc@visora.app',
    password: 'Visora@Strong1',
    role: 'resident',
    unitNumber: 'B-101',
  });
  resident2Token = res2.body.token;

  const vRes = await request(app)
    .post('/api/v1/visitors')
    .set('Authorization', `Bearer ${residentToken}`)
    .send({
      visitorName: 'Ref Visitor',
      visitorPhone: '+91 98111 44444',
      purpose: 'delivery',
      unitNumber: 'A-402',
    });
  visitorId = vRes.body.data._id;
}, 120000);

afterAll(async () => {
  await disconnectDB();
  if (mongoServer) {
    await mongoServer.stop();
  }
}, 30000);

describe('Security Incident Reporting, Uploads, Permissions & Audit Trail Tests', () => {
  it('validates report fields, visitor references, and image uploads', async () => {
    const shortTitle = await request(app)
      .post('/api/v1/incidents')
      .set('Authorization', `Bearer ${residentToken}`)
      .send({ title: 'Hi', description: 'Valid description here' });
    expect(shortTitle.statusCode).toBe(400);

    const badCategory = await request(app)
      .post('/api/v1/incidents')
      .set('Authorization', `Bearer ${residentToken}`)
      .send({
        title: 'Gate Barrier Issue',
        description: 'Barrier arm did not close properly.',
        category: 'invalid_category',
      });
    expect(badCategory.statusCode).toBe(400);

    const badVisitorRef = await request(app)
      .post('/api/v1/incidents')
      .set('Authorization', `Bearer ${residentToken}`)
      .send({
        title: 'Gate Barrier Issue',
        description: 'Barrier arm did not close properly.',
        visitorRef: 'not-an-object-id',
      });
    expect(badVisitorRef.statusCode).toBe(400);

    const badUpload = await request(app)
      .post('/api/v1/incidents')
      .set('Authorization', `Bearer ${residentToken}`)
      .field('title', 'Invalid Upload Test')
      .field('description', 'Uploading a text file instead of image.')
      .attach('photo', Buffer.from('plain text'), {
        filename: 'report.txt',
        contentType: 'text/plain',
      });
    expect(badUpload.statusCode).toBe(400);
  });

  it('creates an incident with optional PNG photo, visitorRef, and initial audit trail', async () => {
    const pngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const res = await request(app)
      .post('/api/v1/incidents')
      .set('Authorization', `Bearer ${residentToken}`)
      .field('title', 'Unauthorized Tailgating at Main Gate')
      .field('description', 'Delivery bike followed resident car without stopping.')
      .field('category', 'unauthorized_entry')
      .field('severity', 'high')
      .field('location', 'Main Gate')
      .field('visitorRef', visitorId)
      .attach('photo', pngBytes, {
        filename: 'evidence.png',
        contentType: 'image/png',
      });

    expect(res.statusCode).toBe(201);
    expect(res.body.data.photoUrl).toMatch(/^data:image\/png;base64,/);
    expect(res.body.data.visitorRef._id).toBe(visitorId);
    expect(res.body.data.auditTrail).toHaveLength(1);
    expect(res.body.data.auditTrail[0].action).toBe('created');
    incidentId = res.body.data._id;
  });

  it('enforces role-based visibility and action restrictions', async () => {
    // Resident 2 cannot see Resident 1's incident
    const r2List = await request(app)
      .get('/api/v1/incidents')
      .set('Authorization', `Bearer ${resident2Token}`);
    expect(r2List.statusCode).toBe(200);
    expect(r2List.body.data).toHaveLength(0);

    // Resident cannot assign or update status
    const resAssign = await request(app)
      .patch(`/api/v1/incidents/${incidentId}/assign`)
      .set('Authorization', `Bearer ${residentToken}`)
      .send({ assigneeId: guardId });
    expect(resAssign.statusCode).toBe(403);

    const resStatus = await request(app)
      .patch(`/api/v1/incidents/${incidentId}/status`)
      .set('Authorization', `Bearer ${residentToken}`)
      .send({ status: 'resolved' });
    expect(resStatus.statusCode).toBe(403);

    // Guard cannot assign incidents (admin only)
    const guardAssign = await request(app)
      .patch(`/api/v1/incidents/${incidentId}/assign`)
      .set('Authorization', `Bearer ${guardToken}`)
      .send({ assigneeId: guardId });
    expect(guardAssign.statusCode).toBe(403);
  });

  it('allows admin to assign and guard to resolve incident with complete audit trail', async () => {
    const assignRes = await request(app)
      .patch(`/api/v1/incidents/${incidentId}/assign`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ assigneeId: guardId, note: 'Investigate CCTV footage' });

    expect(assignRes.statusCode).toBe(200);
    expect(assignRes.body.data.status).toBe('investigating');
    expect(assignRes.body.data.assignedTo._id).toBe(guardId);
    expect(assignRes.body.data.auditTrail).toHaveLength(2);

    const resolveRes = await request(app)
      .patch(`/api/v1/incidents/${incidentId}/status`)
      .set('Authorization', `Bearer ${guardToken}`)
      .send({
        status: 'resolved',
        resolutionNotes: 'Rider warned and gate barrier timing adjusted.',
      });

    expect(resolveRes.statusCode).toBe(200);
    expect(resolveRes.body.data.status).toBe('resolved');
    expect(resolveRes.body.data.resolutionNotes).toContain('Rider warned');
    expect(resolveRes.body.data.auditTrail).toHaveLength(3);
    expect(resolveRes.body.data.auditTrail[2].action).toBe('resolved');
  });
});
