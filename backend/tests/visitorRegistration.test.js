const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

const app = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');

let mongoServer;
let residentToken;
let guardToken;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());

  const resReg = await request(app).post('/api/v1/auth/register').send({
    name: 'Priya Nair',
    email: 'priya.reg@visora.app',
    password: 'Visora@Strong1',
    role: 'resident',
    unitNumber: 'A-402',
  });
  residentToken = resReg.body.token;

  const guardReg = await request(app).post('/api/v1/auth/register').send({
    name: 'Vikram Guard',
    email: 'vikram.reg@visora.app',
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

describe('Visitor Registration Validation & Duplicate Detection Tests', () => {
  it('blocks unauthenticated visitor creation with 401', async () => {
    const res = await request(app).post('/api/v1/visitors').send({
      visitorName: 'Unauth Guest',
      visitorPhone: '+91 98111 22334',
      unitNumber: 'A-402',
    });
    expect(res.statusCode).toBe(401);
  });

  it('rejects empty, invalid phone, invalid purpose, invalid vehicle, and past arrival date', async () => {
    const emptyRes = await request(app)
      .post('/api/v1/visitors')
      .set('Authorization', `Bearer ${residentToken}`)
      .send({ visitorName: '', visitorPhone: '' });
    expect(emptyRes.statusCode).toBe(400);

    const badPhone = await request(app)
      .post('/api/v1/visitors')
      .set('Authorization', `Bearer ${residentToken}`)
      .send({
        visitorName: 'John Doe',
        visitorPhone: '123',
      });
    expect(badPhone.statusCode).toBe(400);

    const badPurpose = await request(app)
      .post('/api/v1/visitors')
      .set('Authorization', `Bearer ${residentToken}`)
      .send({
        visitorName: 'John Doe',
        visitorPhone: '+91 98111 22334',
        purpose: 'invalid_purpose',
      });
    expect(badPurpose.statusCode).toBe(400);

    const badVehicle = await request(app)
      .post('/api/v1/visitors')
      .set('Authorization', `Bearer ${residentToken}`)
      .send({
        visitorName: 'John Doe',
        visitorPhone: '+91 98111 22334',
        vehicleNumber: '@@',
      });
    expect(badVehicle.statusCode).toBe(400);

    const pastDate = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
    const badArrival = await request(app)
      .post('/api/v1/visitors')
      .set('Authorization', `Bearer ${residentToken}`)
      .send({
        visitorName: 'John Doe',
        visitorPhone: '+91 98111 22334',
        expectedAt: pastDate,
      });
    expect(badArrival.statusCode).toBe(400);
    expect(badArrival.body.message).toMatch(/past/i);
  });

  it('registers valid visitor with host, expectedAt, and optional vehicle details', async () => {
    const futureArrival = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    const res = await request(app)
      .post('/api/v1/visitors')
      .set('Authorization', `Bearer ${residentToken}`)
      .send({
        visitorName: 'Arjun Mehta',
        visitorPhone: '+91 98444 55667',
        purpose: 'guest',
        unitNumber: 'A-402',
        hostName: 'Priya Nair',
        expectedAt: futureArrival,
        vehicleNumber: 'ka01ab1234',
        notes: 'Evening visit',
      });

    expect(res.statusCode).toBe(201);
    expect(res.body.data.visitorName).toBe('Arjun Mehta');
    expect(res.body.data.hostName).toBe('Priya Nair');
    expect(res.body.data.vehicleNumber).toBe('KA01AB1234');
    expect(res.body.data.passCode).toHaveLength(6);
  });

  it('prevents duplicate active visitor passes for the same phone and apartment', async () => {
    const dupRes = await request(app)
      .post('/api/v1/visitors')
      .set('Authorization', `Bearer ${guardToken}`)
      .send({
        visitorName: 'Arjun Mehta Duplicate',
        visitorPhone: '+91 98444 55667',
        purpose: 'guest',
        unitNumber: 'A-402',
      });

    expect(dupRes.statusCode).toBe(409);
    expect(dupRes.body.message).toMatch(/already exists/i);
  });
});
