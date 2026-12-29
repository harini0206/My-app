const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

const app = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');

let mongoServer;
let residentToken;
let guardToken;
let guardId;
let adminToken;
let sosId;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());

  const adminRes = await request(app).post('/api/v1/auth/register').send({
    name: 'Admin SOS',
    email: 'admin.sos@visora.app',
    password: 'Visora@Strong1',
    role: 'admin',
  });
  adminToken = adminRes.body.token;

  const guardRes = await request(app).post('/api/v1/auth/register').send({
    name: 'Guard SOS',
    email: 'guard.sos@visora.app',
    password: 'Visora@Strong1',
    role: 'guard',
    unitNumber: 'GATE-1',
  });
  guardToken = guardRes.body.token;
  guardId = guardRes.body.user.id;

  const resReg = await request(app).post('/api/v1/auth/register').send({
    name: 'Priya SOS',
    email: 'priya.sos@visora.app',
    password: 'Visora@Strong1',
    role: 'resident',
    unitNumber: 'A-402',
  });
  residentToken = resReg.body.token;
}, 120000);

afterAll(async () => {
  await disconnectDB();
  if (mongoServer) {
    await mongoServer.stop();
  }
}, 30000);

describe('Emergency SOS Feature, Permissions & Duplicate Prevention Tests', () => {
  it('validates emergencyType and GPS coordinates', async () => {
    const badType = await request(app)
      .post('/api/v1/sos')
      .set('Authorization', `Bearer ${residentToken}`)
      .send({ emergencyType: 'unknown_type' });
    expect(badType.statusCode).toBe(400);

    const badCoords = await request(app)
      .post('/api/v1/sos')
      .set('Authorization', `Bearer ${residentToken}`)
      .send({
        emergencyType: 'medical',
        location: { permissionGranted: true, latitude: 200, longitude: 77 },
      });
    expect(badCoords.statusCode).toBe(400);
  });

  it('triggers SOS with identity, location, timestamp, notifies responders, and blocks duplicates', async () => {
    const res = await request(app)
      .post('/api/v1/sos')
      .set('Authorization', `Bearer ${residentToken}`)
      .send({
        emergencyType: 'medical',
        notes: 'Need ambulance at Block A',
        location: {
          permissionGranted: true,
          latitude: 12.9716,
          longitude: 77.5946,
          addressLabel: 'Block A, Flat A-402',
        },
      });

    expect(res.statusCode).toBe(201);
    expect(res.body.data.reporterName).toBe('Priya SOS');
    expect(res.body.data.unitNumber).toBe('A-402');
    expect(res.body.data.emergencyType).toBe('medical');
    expect(res.body.data.location.permissionGranted).toBe(true);
    expect(res.body.data.location.latitude).toBe(12.9716);
    expect(res.body.data.triggeredAt).toBeTruthy();
    expect(res.body.data.notifiedRecipients.length).toBe(2); // Admin + Guard
    sosId = res.body.data._id;

    // Accidental duplicate SOS within 60s returns 409
    const dupRes = await request(app)
      .post('/api/v1/sos')
      .set('Authorization', `Bearer ${residentToken}`)
      .send({ emergencyType: 'medical' });
    expect(dupRes.statusCode).toBe(409);
  });

  it('enforces guardPermissions.canCreateAlerts and restricts SOS resolution to guard/admin', async () => {
    // Resident cannot acknowledge/resolve SOS
    const resResolve = await request(app)
      .patch(`/api/v1/sos/${sosId}/status`)
      .set('Authorization', `Bearer ${residentToken}`)
      .send({ status: 'resolved' });
    expect(resResolve.statusCode).toBe(403);

    // Revoke guard's alert permission
    await request(app)
      .patch(`/api/v1/guards/${guardId}/manage`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ guardPermissions: { canCreateAlerts: false } });

    const blockedGuardSos = await request(app)
      .post('/api/v1/sos')
      .set('Authorization', `Bearer ${guardToken}`)
      .send({ emergencyType: 'security' });
    expect(blockedGuardSos.statusCode).toBe(403);

    // Guard acknowledges and Admin resolves SOS
    const ackRes = await request(app)
      .patch(`/api/v1/sos/${sosId}/status`)
      .set('Authorization', `Bearer ${guardToken}`)
      .send({ status: 'acknowledged' });
    expect(ackRes.statusCode).toBe(200);
    expect(ackRes.body.data.status).toBe('acknowledged');

    const resolveRes = await request(app)
      .patch(`/api/v1/sos/${sosId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'resolved' });
    expect(resolveRes.statusCode).toBe(200);
    expect(resolveRes.body.data.status).toBe('resolved');

    // History accessible to resident and responders
    const historyRes = await request(app)
      .get('/api/v1/sos')
      .set('Authorization', `Bearer ${residentToken}`);
    expect(historyRes.statusCode).toBe(200);
    expect(historyRes.body.data).toHaveLength(1);
  });
});
