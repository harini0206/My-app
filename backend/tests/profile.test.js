const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

const app = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');

let mongoServer;
let residentToken;
let residentId;
let guardToken;
let adminToken;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());

  const resReg = await request(app).post('/api/v1/auth/register').send({
    name: 'Meera Iyer',
    email: 'meera@visora.app',
    password: 'Visora@Strong1',
    role: 'resident',
    unitNumber: 'A-101',
  });
  residentToken = resReg.body.token;
  residentId = resReg.body.user.id;

  const guardReg = await request(app).post('/api/v1/auth/register').send({
    name: 'Karan Verma',
    email: 'karan@visora.app',
    password: 'Visora@Strong1',
    role: 'guard',
    unitNumber: 'GATE-1',
  });
  guardToken = guardReg.body.token;

  const adminReg = await request(app).post('/api/v1/auth/register').send({
    name: 'Sonia Kapoor',
    email: 'sonia@visora.app',
    password: 'Visora@Strong1',
    role: 'admin',
  });
  adminToken = adminReg.body.token;
}, 120000);

afterAll(async () => {
  await disconnectDB();
  if (mongoServer) {
    await mongoServer.stop();
  }
}, 30000);

describe('Visora Profile Management, Permissions & Avatar Upload Tests', () => {
  it('allows resident and guard to update their own profiles and persists in MongoDB', async () => {
    const resUpdate = await request(app)
      .patch('/api/v1/users/profile')
      .set('Authorization', `Bearer ${residentToken}`)
      .send({
        name: 'Meera Iyer-Nair',
        phone: '+91 98765 43210',
        unitNumber: 'A-402',
        block: 'Tower A',
        emergencyContact: '+91 99887 76655',
      });

    expect(resUpdate.statusCode).toBe(200);
    expect(resUpdate.body.user.name).toBe('Meera Iyer-Nair');
    expect(resUpdate.body.user.unitNumber).toBe('A-402');

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${residentToken}`);
    expect(meRes.statusCode).toBe(200);
    expect(meRes.body.user.phone).toBe('+91 98765 43210');
    expect(meRes.body.user.emergencyContact).toBe('+91 99887 76655');

    const guardUpdate = await request(app)
      .patch('/api/v1/users/profile')
      .set('Authorization', `Bearer ${guardToken}`)
      .send({
        name: 'Karan Verma',
        badgeNumber: 'GRD-042',
        unitNumber: 'GATE-2',
      });
    expect(guardUpdate.statusCode).toBe(200);
    expect(guardUpdate.body.user.badgeNumber).toBe('GRD-042');
  });

  it('rejects invalid profile inputs with 400', async () => {
    const badName = await request(app)
      .patch('/api/v1/users/profile')
      .set('Authorization', `Bearer ${residentToken}`)
      .send({ name: 'A' });
    expect(badName.statusCode).toBe(400);

    const badPhone = await request(app)
      .patch('/api/v1/users/profile')
      .set('Authorization', `Bearer ${residentToken}`)
      .send({ phone: 'abc' });
    expect(badPhone.statusCode).toBe(400);

    const emptyUnit = await request(app)
      .patch('/api/v1/users/profile')
      .set('Authorization', `Bearer ${residentToken}`)
      .send({ unitNumber: '' });
    expect(emptyUnit.statusCode).toBe(400);

    const badAvatarUrl = await request(app)
      .patch('/api/v1/users/profile')
      .set('Authorization', `Bearer ${residentToken}`)
      .send({ avatarUrl: 'ftp://invalid.example.com/pic.png' });
    expect(badAvatarUrl.statusCode).toBe(400);
  });

  it('enforces strict role permissions on profile updates', async () => {
    // Non-admin cannot escalate role via self-profile
    const escalateRes = await request(app)
      .patch('/api/v1/users/profile')
      .set('Authorization', `Bearer ${residentToken}`)
      .send({ role: 'admin' });
    expect(escalateRes.statusCode).toBe(403);

    // Non-admin cannot edit another user via /:id
    const nonAdminEdit = await request(app)
      .patch(`/api/v1/users/${residentId}`)
      .set('Authorization', `Bearer ${guardToken}`)
      .send({ name: 'Hacked Name' });
    expect(nonAdminEdit.statusCode).toBe(403);

    // Admin CAN update another user's profile
    const adminEdit = await request(app)
      .patch(`/api/v1/users/${residentId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ unitNumber: 'B-501', block: 'Tower B' });
    expect(adminEdit.statusCode).toBe(200);
    expect(adminEdit.body.data.unitNumber).toBe('B-501');
  });

  it('uploads valid PNG/JPEG profile photo and rejects invalid file types or missing file', async () => {
    // Missing file
    const missingRes = await request(app)
      .post('/api/v1/users/profile/avatar')
      .set('Authorization', `Bearer ${residentToken}`);
    expect(missingRes.statusCode).toBe(400);

    // Invalid file type (.txt)
    const invalidTypeRes = await request(app)
      .post('/api/v1/users/profile/avatar')
      .set('Authorization', `Bearer ${residentToken}`)
      .attach('avatar', Buffer.from('not-an-image'), {
        filename: 'notes.txt',
        contentType: 'text/plain',
      });
    expect(invalidTypeRes.statusCode).toBe(400);

    // Valid PNG upload
    const pngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const validUpload = await request(app)
      .post('/api/v1/users/profile/avatar')
      .set('Authorization', `Bearer ${residentToken}`)
      .attach('avatar', pngBytes, {
        filename: 'avatar.png',
        contentType: 'image/png',
      });

    expect(validUpload.statusCode).toBe(200);
    expect(validUpload.body.user.avatarUrl).toMatch(/^data:image\/png;base64,/);
  });
});
