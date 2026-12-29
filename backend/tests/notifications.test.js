const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

const app = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');
const { setEmailTransport } = require('../src/services/emailService');
const { setPushTransport, dispatchNotification } = require('../src/services/notificationService');

let mongoServer;
let residentToken;
let residentId;
let otherResidentToken;
let guardToken;
let visitorId;
let passCode;

let failEmail = false;
let failPush = false;
const sentEmails = [];
const sentPushes = [];

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());

  setEmailTransport({
    async sendMail(mail) {
      if (failEmail) throw new Error('SMTP timeout');
      sentEmails.push(mail);
      return { accepted: [mail.to], rejected: [], messageId: 'notif-email-1' };
    },
  });

  setPushTransport({
    async send(payload) {
      if (failPush) throw new Error('FCM gateway error');
      sentPushes.push(payload);
    },
  });

  const resReg = await request(app).post('/api/v1/auth/register').send({
    name: 'Priya Notif',
    email: 'priya.notif@visora.app',
    password: 'Visora@Strong1',
    role: 'resident',
    unitNumber: 'A-402',
  });
  residentToken = resReg.body.token;
  residentId = resReg.body.user.id;

  const otherReg = await request(app).post('/api/v1/auth/register').send({
    name: 'Other Resident',
    email: 'other.notif@visora.app',
    password: 'Visora@Strong1',
    role: 'resident',
    unitNumber: 'B-202',
  });
  otherResidentToken = otherReg.body.token;

  const guardReg = await request(app).post('/api/v1/auth/register').send({
    name: 'Guard Notif',
    email: 'guard.notif@visora.app',
    password: 'Visora@Strong1',
    role: 'guard',
    unitNumber: 'GATE-1',
  });
  guardToken = guardReg.body.token;
}, 120000);

afterAll(async () => {
  setEmailTransport(null);
  setPushTransport(null);
  await disconnectDB();
  if (mongoServer) {
    await mongoServer.stop();
  }
}, 30000);

beforeEach(() => {
  failEmail = false;
  failPush = false;
  sentEmails.length = 0;
  sentPushes.length = 0;
});

describe('Notification System, Preferences, Privacy, Deduplication & Retry Tests', () => {
  it('triggers notifications on visitor walk-in approval, arrival, and departure', async () => {
    const walkIn = await request(app)
      .post('/api/v1/visitors')
      .set('Authorization', `Bearer ${guardToken}`)
      .send({
        visitorName: 'Delivery Sam',
        visitorPhone: '+91 98111 55555',
        purpose: 'delivery',
        unitNumber: 'A-402',
      });
    expect(walkIn.statusCode).toBe(201);
    visitorId = walkIn.body.data._id;
    passCode = walkIn.body.data.passCode;

    // Resident approves walk-in, then Guard verifies (arrival) and checks out (departure)
    await request(app)
      .patch(`/api/v1/visitors/${visitorId}/status`)
      .set('Authorization', `Bearer ${residentToken}`)
      .send({ status: 'approved' });

    await request(app)
      .post('/api/v1/visitors/verify-pass')
      .set('Authorization', `Bearer ${guardToken}`)
      .send({ passCode });

    await request(app)
      .patch(`/api/v1/visitors/${visitorId}/status`)
      .set('Authorization', `Bearer ${guardToken}`)
      .send({ status: 'checked_out' });

    const listRes = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${residentToken}`);
    expect(listRes.statusCode).toBe(200);
    expect(listRes.body.unreadCount).toBe(3);
    expect(listRes.body.data.map((n) => n.type)).toEqual(
      expect.arrayContaining(['visitor_approval', 'visitor_arrival', 'visitor_departure'])
    );
  });

  it('prevents duplicate notifications using dedupKey', async () => {
    const before = await request(app)
      .get('/api/v1/notifications/unread-count')
      .set('Authorization', `Bearer ${residentToken}`);

    await dispatchNotification({
      recipientIds: [residentId],
      type: 'system',
      title: 'Unique Notice',
      message: 'Should only appear once.',
      dedupKey: 'unique-system-notice-1',
    });

    await dispatchNotification({
      recipientIds: [residentId],
      type: 'system',
      title: 'Unique Notice',
      message: 'Should only appear once.',
      dedupKey: 'unique-system-notice-1',
    });

    const after = await request(app)
      .get('/api/v1/notifications/unread-count')
      .set('Authorization', `Bearer ${residentToken}`);
    expect(after.body.unreadCount).toBe(before.body.unreadCount + 1);
  });

  it('protects notification privacy across users and updates unread counts on read/read-all', async () => {
    const listRes = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${residentToken}`);
    const targetId = listRes.body.data[0]._id;

    // Another user cannot see or mark resident's notification as read
    const otherList = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${otherResidentToken}`);
    expect(otherList.body.data).toHaveLength(0);

    const forbiddenRead = await request(app)
      .patch(`/api/v1/notifications/${targetId}/read`)
      .set('Authorization', `Bearer ${otherResidentToken}`);
    expect(forbiddenRead.statusCode).toBe(403);

    // Owner marks one read, then marks all read
    const markOne = await request(app)
      .patch(`/api/v1/notifications/${targetId}/read`)
      .set('Authorization', `Bearer ${residentToken}`);
    expect(markOne.statusCode).toBe(200);
    expect(markOne.body.data.isRead).toBe(true);

    const markAll = await request(app)
      .patch('/api/v1/notifications/read-all')
      .set('Authorization', `Bearer ${residentToken}`);
    expect(markAll.statusCode).toBe(200);
    expect(markAll.body.unreadCount).toBe(0);
  });

  it('records email/push delivery failures and succeeds on retry', async () => {
    // Enable push with token
    const prefRes = await request(app)
      .patch('/api/v1/notifications/preferences')
      .set('Authorization', `Bearer ${residentToken}`)
      .send({ push: true, email: true, pushToken: 'fcm-device-token-123' });
    expect(prefRes.statusCode).toBe(200);
    expect(prefRes.body.user.notificationPreferences.push).toBe(true);

    failEmail = true;
    failPush = true;

    const [created] = await dispatchNotification({
      recipientIds: [residentId],
      type: 'emergency_alert',
      title: 'Test Delivery Failure',
      message: 'Simulating SMTP and FCM outage.',
      dedupKey: 'retry-test-1',
    });

    expect(created.channels.email.status).toBe('failed');
    expect(created.channels.email.lastError).toMatch(/SMTP timeout/);
    expect(created.channels.push.status).toBe('failed');
    expect(created.channels.push.lastError).toMatch(/FCM gateway error/);

    // Recover providers and retry
    failEmail = false;
    failPush = false;

    const retryRes = await request(app)
      .post(`/api/v1/notifications/${created._id}/retry`)
      .set('Authorization', `Bearer ${residentToken}`);
    expect(retryRes.statusCode).toBe(200);
    expect(retryRes.body.data.channels.email.status).toBe('sent');
    expect(retryRes.body.data.channels.push.status).toBe('sent');
    expect(retryRes.body.data.channels.email.attempts).toBe(2);
    expect(sentEmails).toHaveLength(1);
    expect(sentPushes).toHaveLength(1);
  });

  it('respects disabled category preferences and rejects invalid preference types', async () => {
    const badPref = await request(app)
      .patch('/api/v1/notifications/preferences')
      .set('Authorization', `Bearer ${residentToken}`)
      .send({ email: 'yes' });
    expect(badPref.statusCode).toBe(400);

    await request(app)
      .patch('/api/v1/notifications/preferences')
      .set('Authorization', `Bearer ${residentToken}`)
      .send({ visitorUpdates: false });

    const skipped = await dispatchNotification({
      recipientIds: [residentId],
      type: 'visitor_arrival',
      title: 'Should Be Skipped',
      message: 'Visitor updates disabled.',
      dedupKey: 'skipped-pref-1',
    });
    expect(skipped).toHaveLength(0);
  });
});
