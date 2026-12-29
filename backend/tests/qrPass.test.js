const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

const app = require('../src/app');
const VisitorLog = require('../src/models/VisitorLog');
const { connectDB, disconnectDB } = require('../src/config/db');

let mongoServer;
let residentAToken;
let residentBToken;
let guardToken;
let approvedVisitorId;
let issuedQrData;
let issuedPassCode;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());

  const resA = await request(app).post('/api/v1/auth/register').send({
    name: 'Resident A',
    email: 'qr.resa@visora.app',
    password: 'Visora@Strong1',
    role: 'resident',
    unitNumber: 'A-402',
  });
  residentAToken = resA.body.token;

  const resB = await request(app).post('/api/v1/auth/register').send({
    name: 'Resident B',
    email: 'qr.resb@visora.app',
    password: 'Visora@Strong1',
    role: 'resident',
    unitNumber: 'B-101',
  });
  residentBToken = resB.body.token;

  const guardRes = await request(app).post('/api/v1/auth/register').send({
    name: 'Guard QR',
    email: 'qr.guard@visora.app',
    password: 'Visora@Strong1',
    role: 'guard',
    unitNumber: 'GATE-1',
  });
  guardToken = guardRes.body.token;
}, 120000);

afterAll(async () => {
  await disconnectDB();
  if (mongoServer) {
    await mongoServer.stop();
  }
}, 30000);

describe('Secure Time-Limited QR Pass Generation & Verification', () => {
  it('generates unique, time-limited QR pass on pre-approval and blocks unauthorized access', async () => {
    const createRes = await request(app)
      .post('/api/v1/visitors')
      .set('Authorization', `Bearer ${residentAToken}`)
      .send({
        visitorName: 'QR Guest One',
        visitorPhone: '+91 98111 77771',
        purpose: 'guest',
        unitNumber: 'A-402',
      });

    expect(createRes.statusCode).toBe(201);
    expect(createRes.body.qrPass).toBeTruthy();
    expect(createRes.body.qrPass.qrToken).toHaveLength(64);
    expect(createRes.body.qrPass.qrData).toContain('visora://pass?');

    approvedVisitorId = createRes.body.data._id;
    issuedQrData = createRes.body.qrPass.qrData;
    issuedPassCode = createRes.body.data.passCode;

    // Another resident cannot generate QR for A-402
    const unauthRes = await request(app)
      .post(`/api/v1/visitors/${approvedVisitorId}/qr`)
      .set('Authorization', `Bearer ${residentBToken}`);
    expect(unauthRes.statusCode).toBe(403);

    // Guard cannot generate QR passes
    const guardGenRes = await request(app)
      .post(`/api/v1/visitors/${approvedVisitorId}/qr`)
      .set('Authorization', `Bearer ${guardToken}`);
    expect(guardGenRes.statusCode).toBe(403);
  });

  it('rejects guessed QR tokens and unauthorized resident scan attempts', async () => {
    // Resident cannot call verify-pass
    const residentScan = await request(app)
      .post('/api/v1/visitors/verify-pass')
      .set('Authorization', `Bearer ${residentAToken}`)
      .send({ qrToken: issuedQrData });
    expect(residentScan.statusCode).toBe(403);

    // Guessed token fails with 404
    const guessedScan = await request(app)
      .post('/api/v1/visitors/verify-pass')
      .set('Authorization', `Bearer ${guardToken}`)
      .send({ qrToken: '0000000000000000000000000000000000000000000000000000000000000000' });
    expect(guessedScan.statusCode).toBe(404);
  });

  it('allows guard to scan valid QR pass, records verification, and rejects duplicate scans', async () => {
    const scanRes = await request(app)
      .post('/api/v1/visitors/verify-pass')
      .set('Authorization', `Bearer ${guardToken}`)
      .send({ qrToken: issuedQrData });

    expect(scanRes.statusCode).toBe(200);
    expect(scanRes.body.data.status).toBe('checked_in');
    expect(scanRes.body.data.verifiedBy).toBeTruthy();
    expect(scanRes.body.data.verifiedAt).toBeTruthy();
    expect(scanRes.body.data.qrTokenHash).toBeUndefined();

    // Duplicate scan of same QR token must be rejected
    const dupQrScan = await request(app)
      .post('/api/v1/visitors/verify-pass')
      .set('Authorization', `Bearer ${guardToken}`)
      .send({ qrToken: issuedQrData });
    expect(dupQrScan.statusCode).toBe(404);

    // Duplicate scan using passCode must also be rejected because already checked_in
    const dupCodeScan = await request(app)
      .post('/api/v1/visitors/verify-pass')
      .set('Authorization', `Bearer ${guardToken}`)
      .send({ passCode: issuedPassCode });
    expect(dupCodeScan.statusCode).toBe(400);
  });

  it('rejects expired QR passes and marks them expired', async () => {
    const createRes = await request(app)
      .post('/api/v1/visitors')
      .set('Authorization', `Bearer ${residentAToken}`)
      .send({
        visitorName: 'QR Guest Expired',
        visitorPhone: '+91 98111 77772',
        purpose: 'delivery',
        unitNumber: 'A-402',
      });

    const expId = createRes.body.data._id;
    const expQrToken = createRes.body.qrPass.qrToken;

    await VisitorLog.findByIdAndUpdate(expId, {
      qrExpiresAt: new Date(Date.now() - 60 * 1000),
    });

    const scanExpired = await request(app)
      .post('/api/v1/visitors/verify-pass')
      .set('Authorization', `Bearer ${guardToken}`)
      .send({ qrToken: expQrToken });

    expect(scanExpired.statusCode).toBe(400);
    expect(scanExpired.body.message).toMatch(/expired/i);

    const updated = await VisitorLog.findById(expId);
    expect(updated.status).toBe('expired');
  });
});
