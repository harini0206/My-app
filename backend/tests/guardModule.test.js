const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

const app = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');

let mongoServer;
let adminToken;
let guardToken;
let guardId;
let residentToken;
let residentId;
let shiftId;
let visitorId;
let passCode;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());

  const adminRes = await request(app).post('/api/v1/auth/register').send({
    name: 'Admin GuardMgr',
    email: 'admin.grd@visora.app',
    password: 'Visora@Strong1',
    role: 'admin',
  });
  adminToken = adminRes.body.token;

  const guardRes = await request(app).post('/api/v1/auth/register').send({
    name: 'Vikram Guard',
    email: 'vikram.grd@visora.app',
    password: 'Visora@Strong1',
    role: 'guard',
    unitNumber: 'GATE-1',
  });
  guardToken = guardRes.body.token;
  guardId = guardRes.body.user.id;

  const resReg = await request(app).post('/api/v1/auth/register').send({
    name: 'Priya Resident',
    email: 'priya.grd@visora.app',
    password: 'Visora@Strong1',
    role: 'resident',
    unitNumber: 'A-402',
  });
  residentToken = resReg.body.token;
  residentId = resReg.body.user.id;

  const vRes = await request(app)
    .post('/api/v1/visitors')
    .set('Authorization', `Bearer ${residentToken}`)
    .send({
      visitorName: 'Rohan Guest',
      visitorPhone: '+91 98111 99999',
      purpose: 'guest',
      unitNumber: 'A-402',
    });
  visitorId = vRes.body.data._id;
  passCode = vRes.body.data.passCode;
}, 120000);

afterAll(async () => {
  await disconnectDB();
  if (mongoServer) {
    await mongoServer.stop();
  }
}, 30000);

describe('Security Guard Module, Shifts, Permissions & Activity Tests', () => {
  it('enforces role restrictions on guard management and shift routes', async () => {
    const resGuards = await request(app)
      .get('/api/v1/guards')
      .set('Authorization', `Bearer ${residentToken}`);
    expect(resGuards.statusCode).toBe(403);

    const guardListAll = await request(app)
      .get('/api/v1/guards')
      .set('Authorization', `Bearer ${guardToken}`);
    expect(guardListAll.statusCode).toBe(403);

    const guardCreateShift = await request(app)
      .post('/api/v1/guards/shifts')
      .set('Authorization', `Bearer ${guardToken}`)
      .send({
        guardId,
        gateLocation: 'Main Gate',
        startTime: new Date().toISOString(),
        endTime: new Date(Date.now() + 3600000).toISOString(),
      });
    expect(guardCreateShift.statusCode).toBe(403);
  });

  it('validates shift inputs and allows admin to assign a guard shift', async () => {
    const now = Date.now();
    // Invalid time range
    const badRange = await request(app)
      .post('/api/v1/guards/shifts')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        guardId,
        gateLocation: 'Main Gate',
        startTime: new Date(now + 3600000).toISOString(),
        endTime: new Date(now).toISOString(),
      });
    expect(badRange.statusCode).toBe(400);

    // Assigning shift to a resident fails
    const nonGuard = await request(app)
      .post('/api/v1/guards/shifts')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        guardId: residentId,
        gateLocation: 'Main Gate',
        startTime: new Date(now).toISOString(),
        endTime: new Date(now + 8 * 3600000).toISOString(),
      });
    expect(nonGuard.statusCode).toBe(400);

    // Valid shift creation
    const created = await request(app)
      .post('/api/v1/guards/shifts')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        guardId,
        gateLocation: 'Gate 2',
        shiftType: 'morning',
        startTime: new Date(now).toISOString(),
        endTime: new Date(now + 8 * 3600000).toISOString(),
        notes: 'Morning gate duty',
      });
    expect(created.statusCode).toBe(201);
    expect(created.body.data.gateLocation).toBe('Gate 2');
    shiftId = created.body.data._id;
  });

  it('allows guard to start and complete shift, updating dutyStatus and recording activity', async () => {
    const startRes = await request(app)
      .patch(`/api/v1/guards/shifts/${shiftId}/status`)
      .set('Authorization', `Bearer ${guardToken}`)
      .send({ status: 'active' });
    expect(startRes.statusCode).toBe(200);
    expect(startRes.body.data.status).toBe('active');
    expect(startRes.body.data.guard.dutyStatus).toBe('on_duty');

    const completeRes = await request(app)
      .patch(`/api/v1/guards/shifts/${shiftId}/status`)
      .set('Authorization', `Bearer ${guardToken}`)
      .send({ status: 'completed' });
    expect(completeRes.statusCode).toBe(200);
    expect(completeRes.body.data.guard.dutyStatus).toBe('off_duty');

    const actRes = await request(app)
      .get('/api/v1/guards/activities')
      .set('Authorization', `Bearer ${guardToken}`);
    expect(actRes.statusCode).toBe(200);
    expect(actRes.body.data.some((a) => a.action === 'shift_started')).toBe(true);
    expect(actRes.body.data.some((a) => a.action === 'shift_ended')).toBe(true);
  });

  it('enforces admin-configured guardPermissions on visitor operations and logs check-in/out', async () => {
    // Admin revokes pass verification & check-in/out permissions
    const revokeRes = await request(app)
      .patch(`/api/v1/guards/${guardId}/manage`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        dutyStatus: 'on_duty',
        assignedGate: 'Gate 2',
        guardPermissions: {
          canVerifyPasses: false,
          canCheckInOut: false,
        },
      });
    expect(revokeRes.statusCode).toBe(200);
    expect(revokeRes.body.data.guardPermissions.canVerifyPasses).toBe(false);

    // Guard blocked from verifying pass
    const blockedVerify = await request(app)
      .post('/api/v1/visitors/verify-pass')
      .set('Authorization', `Bearer ${guardToken}`)
      .send({ passCode });
    expect(blockedVerify.statusCode).toBe(403);

    // Guard blocked from checking visitor in
    const blockedCheckIn = await request(app)
      .patch(`/api/v1/visitors/${visitorId}/status`)
      .set('Authorization', `Bearer ${guardToken}`)
      .send({ status: 'checked_in' });
    expect(blockedCheckIn.statusCode).toBe(403);

    // Admin restores permissions
    await request(app)
      .patch(`/api/v1/guards/${guardId}/manage`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        guardPermissions: {
          canVerifyPasses: true,
          canCheckInOut: true,
        },
      });

    // Guard verifies pass and checks visitor out
    const okVerify = await request(app)
      .post('/api/v1/visitors/verify-pass')
      .set('Authorization', `Bearer ${guardToken}`)
      .send({ passCode });
    expect(okVerify.statusCode).toBe(200);

    const okOut = await request(app)
      .patch(`/api/v1/visitors/${visitorId}/status`)
      .set('Authorization', `Bearer ${guardToken}`)
      .send({ status: 'checked_out' });
    expect(okOut.statusCode).toBe(200);

    const adminActRes = await request(app)
      .get(`/api/v1/guards/activities?guardId=${guardId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminActRes.statusCode).toBe(200);
    expect(adminActRes.body.data.some((a) => a.action === 'pass_verified')).toBe(true);
    expect(adminActRes.body.data.some((a) => a.action === 'visitor_checked_out')).toBe(true);
  });
});
