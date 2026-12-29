const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');

const app = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');

let mongoServer;
let residentToken;
let guardToken;
let adminToken;
let createdPassCode;
let createdVisitorId;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());
}, 120000);

afterAll(async () => {
  await disconnectDB();
  if (mongoServer) {
    await mongoServer.stop();
  }
}, 30000);

describe('Visora API Integration Tests', () => {
  it('GET /api/v1/health returns connected status', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.database).toBe('connected');
  });

  it('registers resident, guard, and admin users', async () => {
    const residentRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Priya Nair',
      email: 'priya@visora.app',
      password: 'Password123!',
      role: 'resident',
      unitNumber: 'A-402',
      block: 'Block A',
    });
    expect(residentRes.statusCode).toBe(201);
    residentToken = residentRes.body.token;

    const guardRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Vikram Singh',
      email: 'vikram@visora.app',
      password: 'Password123!',
      role: 'guard',
      unitNumber: 'GATE-1',
    });
    expect(guardRes.statusCode).toBe(201);
    guardToken = guardRes.body.token;

    const adminRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Aarav Mehta',
      email: 'aarav@visora.app',
      password: 'Password123!',
      role: 'admin',
    });
    expect(adminRes.statusCode).toBe(201);
    adminToken = adminRes.body.token;
  });

  it('resident creates a pre-approved visitor pass', async () => {
    const res = await request(app)
      .post('/api/v1/visitors')
      .set('Authorization', `Bearer ${residentToken}`)
      .send({
        visitorName: 'Rohan Kapoor',
        visitorPhone: '+91 98111 22334',
        purpose: 'guest',
        vehicleNumber: 'KA01MJ4821',
        notes: 'Dinner guest',
      });

    expect(res.statusCode).toBe(201);
    expect(res.body.data.status).toBe('approved');
    expect(res.body.data.passCode).toHaveLength(6);
    createdPassCode = res.body.data.passCode;
    createdVisitorId = res.body.data._id;
  });

  it('guard verifies visitor passCode and checks visitor in', async () => {
    const res = await request(app)
      .post('/api/v1/visitors/verify-pass')
      .set('Authorization', `Bearer ${guardToken}`)
      .send({ passCode: createdPassCode, autoCheckIn: true });

    expect(res.statusCode).toBe(200);
    expect(res.body.data.status).toBe('checked_in');
    expect(res.body.data.checkInAt).toBeTruthy();
  });

  it('guard checks visitor out and stats reflect it', async () => {
    const outRes = await request(app)
      .patch(`/api/v1/visitors/${createdVisitorId}/status`)
      .set('Authorization', `Bearer ${guardToken}`)
      .send({ status: 'checked_out' });

    expect(outRes.statusCode).toBe(200);
    expect(outRes.body.data.status).toBe('checked_out');

    const statsRes = await request(app)
      .get('/api/v1/visitors/stats')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(statsRes.statusCode).toBe(200);
    expect(statsRes.body.data.checkedOut).toBe(1);
    expect(statsRes.body.data.todayTotal).toBe(1);
  });

  it('admin can list users and guard can create an alert', async () => {
    const usersRes = await request(app)
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(usersRes.statusCode).toBe(200);
    expect(usersRes.body.count).toBe(3);

    const alertRes = await request(app)
      .post('/api/v1/alerts')
      .set('Authorization', `Bearer ${guardToken}`)
      .send({
        title: 'Tailgating attempt at Gate 1',
        description: 'Unverified scooter tried to follow resident car.',
        severity: 'high',
        gateLocation: 'Gate 1',
      });
    expect(alertRes.statusCode).toBe(201);
    expect(alertRes.body.data.status).toBe('active');
    expect(mongoose.connection.readyState).toBe(1);
  });
});
