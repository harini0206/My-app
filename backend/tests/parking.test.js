const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

const app = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');

let mongoServer;
let adminToken;
let guardToken;
let resident1Token;
let resident2Token;
let visitorSlotId;
let residentSlotId;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());

  const adminRes = await request(app).post('/api/v1/auth/register').send({
    name: 'Admin Park',
    email: 'admin.park@visora.app',
    password: 'Visora@Strong1',
    role: 'admin',
  });
  adminToken = adminRes.body.token;

  const guardRes = await request(app).post('/api/v1/auth/register').send({
    name: 'Guard Park',
    email: 'guard.park@visora.app',
    password: 'Visora@Strong1',
    role: 'guard',
    unitNumber: 'GATE-1',
  });
  guardToken = guardRes.body.token;

  const r1 = await request(app).post('/api/v1/auth/register').send({
    name: 'Resident One',
    email: 'res1.park@visora.app',
    password: 'Visora@Strong1',
    role: 'resident',
    unitNumber: 'A-402',
  });
  resident1Token = r1.body.token;

  const r2 = await request(app).post('/api/v1/auth/register').send({
    name: 'Resident Two',
    email: 'res2.park@visora.app',
    password: 'Visora@Strong1',
    role: 'resident',
    unitNumber: 'B-101',
  });
  resident2Token = r2.body.token;

  const vSlot = await request(app)
    .post('/api/v1/parking/slots')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ slotCode: 'V-10', zone: 'Visitor Bay', slotType: 'visitor' });
  visitorSlotId = vSlot.body.data._id;

  const rSlot = await request(app)
    .post('/api/v1/parking/slots')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ slotCode: 'R-10', zone: 'Basement A', slotType: 'resident' });
  residentSlotId = rSlot.body.data._id;
}, 120000);

afterAll(async () => {
  await disconnectDB();
  if (mongoServer) {
    await mongoServer.stop();
  }
}, 30000);

describe('Parking Management, Concurrency, Duplicates & Checkout Tests', () => {
  it('restricts slot creation to admins and validates vehicle numbers', async () => {
    const resCreate = await request(app)
      .post('/api/v1/parking/slots')
      .set('Authorization', `Bearer ${resident1Token}`)
      .send({ slotCode: 'V-99' });
    expect(resCreate.statusCode).toBe(403);

    const badVehicle = await request(app)
      .post('/api/v1/parking/allocate')
      .set('Authorization', `Bearer ${guardToken}`)
      .send({ slotId: visitorSlotId, vehicleNumber: '!' });
    expect(badVehicle.statusCode).toBe(400);
  });

  it('prevents simultaneous double-allocation on the same slot', async () => {
    const [req1, req2] = await Promise.all([
      request(app)
        .post('/api/v1/parking/allocate')
        .set('Authorization', `Bearer ${guardToken}`)
        .send({
          slotId: visitorSlotId,
          vehicleNumber: 'KA01AB1001',
          vehicleType: 'car',
          ownerType: 'visitor',
          unitNumber: 'A-402',
        }),
      request(app)
        .post('/api/v1/parking/allocate')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          slotId: visitorSlotId,
          vehicleNumber: 'KA01AB1002',
          vehicleType: 'car',
          ownerType: 'visitor',
          unitNumber: 'B-101',
        }),
    ]);

    const statuses = [req1.statusCode, req2.statusCode].sort();
    expect(statuses).toEqual([201, 409]);
  });

  it('prevents duplicate active vehicle allocation across different slots', async () => {
    const winnerVehicle =
      (await request(app)
        .get('/api/v1/parking/history?status=active')
        .set('Authorization', `Bearer ${guardToken}`)).body.data[0].vehicleNumber;

    const dupVehicle = await request(app)
      .post('/api/v1/parking/allocate')
      .set('Authorization', `Bearer ${resident1Token}`)
      .send({
        slotId: residentSlotId,
        vehicleNumber: winnerVehicle,
        vehicleType: 'car',
        ownerType: 'resident',
      });
    expect(dupVehicle.statusCode).toBe(409);
    expect(dupVehicle.body.message).toMatch(/already parked/i);
  });

  it('enforces release permissions and completes checkout with parking history', async () => {
    const activeBefore = (await request(app)
      .get('/api/v1/parking/history?status=active')
      .set('Authorization', `Bearer ${guardToken}`)).body.data[0].vehicleNumber;

    // Resident 2 cannot release a slot allocated by guard/resident 1
    const unauthRelease = await request(app)
      .post(`/api/v1/parking/release/${visitorSlotId}`)
      .set('Authorization', `Bearer ${resident2Token}`);
    expect(unauthRelease.statusCode).toBe(403);

    // Guard releases the visitor slot
    const releaseRes = await request(app)
      .post(`/api/v1/parking/release/${visitorSlotId}`)
      .set('Authorization', `Bearer ${guardToken}`);
    expect(releaseRes.statusCode).toBe(200);
    expect(releaseRes.body.data.slot.status).toBe('available');
    expect(releaseRes.body.data.record.status).toBe('released');
    expect(releaseRes.body.data.record.checkOutAt).toBeTruthy();

    // Releasing an already available slot returns 400
    const repeatRelease = await request(app)
      .post(`/api/v1/parking/release/${visitorSlotId}`)
      .set('Authorization', `Bearer ${guardToken}`);
    expect(repeatRelease.statusCode).toBe(400);

    // Parking history reflects the completed session
    const historyRes = await request(app)
      .get(`/api/v1/parking/history?vehicleNumber=${activeBefore}`)
      .set('Authorization', `Bearer ${guardToken}`);
    expect(historyRes.statusCode).toBe(200);
    expect(historyRes.body.data).toHaveLength(1);
    expect(historyRes.body.data[0].status).toBe('released');
  });
});
