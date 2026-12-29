const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

const app = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');

let mongoServer;
let resident1Token;
let resident2Token;
let guardToken;
let guardId;
let adminToken;
let complaintId;
let referenceNumber;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());

  const adminRes = await request(app).post('/api/v1/auth/register').send({
    name: 'Admin Cmp',
    email: 'admin.cmp@visora.app',
    password: 'Visora@Strong1',
    role: 'admin',
  });
  adminToken = adminRes.body.token;

  const guardRes = await request(app).post('/api/v1/auth/register').send({
    name: 'Guard Cmp',
    email: 'guard.cmp@visora.app',
    password: 'Visora@Strong1',
    role: 'guard',
    unitNumber: 'GATE-1',
  });
  guardToken = guardRes.body.token;
  guardId = guardRes.body.user.id;

  const r1 = await request(app).post('/api/v1/auth/register').send({
    name: 'Resident One',
    email: 'res1.cmp@visora.app',
    password: 'Visora@Strong1',
    role: 'resident',
    unitNumber: 'A-402',
  });
  resident1Token = r1.body.token;

  const r2 = await request(app).post('/api/v1/auth/register').send({
    name: 'Resident Two',
    email: 'res2.cmp@visora.app',
    password: 'Visora@Strong1',
    role: 'resident',
    unitNumber: 'B-101',
  });
  resident2Token = r2.body.token;
}, 120000);

afterAll(async () => {
  await disconnectDB();
  if (mongoServer) {
    await mongoServer.stop();
  }
}, 30000);

describe('Complaint & Feedback System Tests', () => {
  it('validates complaint fields, category, type, and image uploads', async () => {
    const shortTitle = await request(app)
      .post('/api/v1/complaints')
      .set('Authorization', `Bearer ${resident1Token}`)
      .send({ title: 'No', description: 'Valid description' });
    expect(shortTitle.statusCode).toBe(400);

    const badCat = await request(app)
      .post('/api/v1/complaints')
      .set('Authorization', `Bearer ${resident1Token}`)
      .send({ title: 'Water Leak', description: 'Corridor pipe leaking', category: 'invalid_cat' });
    expect(badCat.statusCode).toBe(400);

    const badUpload = await request(app)
      .post('/api/v1/complaints')
      .set('Authorization', `Bearer ${resident1Token}`)
      .field('title', 'Invalid Upload')
      .field('description', 'Uploading a text file instead of image')
      .attach('image', Buffer.from('not-image'), {
        filename: 'doc.txt',
        contentType: 'text/plain',
      });
    expect(badUpload.statusCode).toBe(400);
  });

  it('submits a complaint with PNG image and generates a trackable referenceNumber', async () => {
    const pngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const res = await request(app)
      .post('/api/v1/complaints')
      .set('Authorization', `Bearer ${resident1Token}`)
      .field('type', 'complaint')
      .field('title', 'Basement Water Leakage')
      .field('description', 'Pipe near parking pillar 4 is leaking continuously.')
      .field('category', 'maintenance')
      .attach('image', pngBytes, {
        filename: 'leak.png',
        contentType: 'image/png',
      });

    expect(res.statusCode).toBe(201);
    expect(res.body.data.referenceNumber).toMatch(/^CMP-[A-Z0-9]{6,}$/);
    expect(res.body.data.imageUrl).toMatch(/^data:image\/png;base64,/);
    expect(res.body.data.status).toBe('open');
    expect(res.body.data.timeline).toHaveLength(1);

    complaintId = res.body.data._id;
    referenceNumber = res.body.data.referenceNumber;
  });

  it('enforces privacy and admin-only management permissions', async () => {
    // Resident 2 cannot see Resident 1's complaint
    const r2List = await request(app)
      .get('/api/v1/complaints')
      .set('Authorization', `Bearer ${resident2Token}`);
    expect(r2List.statusCode).toBe(200);
    expect(r2List.body.data).toHaveLength(0);

    // Resident & Guard cannot call admin manage endpoint
    const resManage = await request(app)
      .patch(`/api/v1/complaints/${complaintId}/manage`)
      .set('Authorization', `Bearer ${resident1Token}`)
      .send({ status: 'resolved' });
    expect(resManage.statusCode).toBe(403);

    const guardManage = await request(app)
      .patch(`/api/v1/complaints/${complaintId}/manage`)
      .set('Authorization', `Bearer ${guardToken}`)
      .send({ status: 'resolved' });
    expect(guardManage.statusCode).toBe(403);
  });

  it('allows admin to assign, respond, and resolve complaint with timeline & reference search', async () => {
    const progressRes = await request(app)
      .patch(`/api/v1/complaints/${complaintId}/manage`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        assignedTo: guardId,
        status: 'in_progress',
        adminResponse: 'Plumber dispatched to inspect pillar 4.',
      });

    expect(progressRes.statusCode).toBe(200);
    expect(progressRes.body.data.status).toBe('in_progress');
    expect(progressRes.body.data.adminResponse).toContain('Plumber dispatched');
    expect(progressRes.body.data.timeline.length).toBeGreaterThanOrEqual(3);

    const resolveRes = await request(app)
      .patch(`/api/v1/complaints/${complaintId}/manage`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: 'resolved',
        adminResponse: 'Pipe joint replaced and tested.',
      });

    expect(resolveRes.statusCode).toBe(200);
    expect(resolveRes.body.data.status).toBe('resolved');
    expect(resolveRes.body.data.resolvedAt).toBeTruthy();

    // Resident tracks by referenceNumber
    const trackRes = await request(app)
      .get(`/api/v1/complaints?search=${referenceNumber}`)
      .set('Authorization', `Bearer ${resident1Token}`);
    expect(trackRes.statusCode).toBe(200);
    expect(trackRes.body.data).toHaveLength(1);
    expect(trackRes.body.data[0].status).toBe('resolved');
  });
});
