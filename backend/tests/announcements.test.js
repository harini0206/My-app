const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

const app = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');

let mongoServer;
let adminToken;
let residentToken;
let guardToken;
let announcementId;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());

  const adminRes = await request(app).post('/api/v1/auth/register').send({
    name: 'Admin Ann',
    email: 'admin.ann@visora.app',
    password: 'Visora@Strong1',
    role: 'admin',
  });
  adminToken = adminRes.body.token;

  const resReg = await request(app).post('/api/v1/auth/register').send({
    name: 'Resident Ann',
    email: 'res.ann@visora.app',
    password: 'Visora@Strong1',
    role: 'resident',
    unitNumber: 'A-402',
  });
  residentToken = resReg.body.token;

  const guardRes = await request(app).post('/api/v1/auth/register').send({
    name: 'Guard Ann',
    email: 'guard.ann@visora.app',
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

describe('Community Announcement System Tests', () => {
  it('blocks non-admin creation and archiving with 403', async () => {
    const resCreate = await request(app)
      .post('/api/v1/announcements')
      .set('Authorization', `Bearer ${residentToken}`)
      .send({ title: 'Unauthorized', body: 'Should be blocked' });
    expect(resCreate.statusCode).toBe(403);

    const guardCreate = await request(app)
      .post('/api/v1/announcements')
      .set('Authorization', `Bearer ${guardToken}`)
      .send({ title: 'Unauthorized', body: 'Should be blocked' });
    expect(guardCreate.statusCode).toBe(403);
  });

  it('validates content, categories, dates, and attachments', async () => {
    const shortTitle = await request(app)
      .post('/api/v1/announcements')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Hi', body: 'Valid description body' });
    expect(shortTitle.statusCode).toBe(400);

    const badCategory = await request(app)
      .post('/api/v1/announcements')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Valid Title', body: 'Valid description body', category: 'invalid_cat' });
    expect(badCategory.statusCode).toBe(400);

    const badAttachmentUrl = await request(app)
      .post('/api/v1/announcements')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Valid Title',
        body: 'Valid description body',
        attachments: [{ name: 'Bad', url: 'ftp://bad-url.example.com/file.pdf' }],
      });
    expect(badAttachmentUrl.statusCode).toBe(400);

    const badUpload = await request(app)
      .post('/api/v1/announcements')
      .set('Authorization', `Bearer ${adminToken}`)
      .field('title', 'Bad File')
      .field('body', 'Attempting unsupported file upload.')
      .attach('attachment', Buffer.from('exe-bytes'), {
        filename: 'malware.exe',
        contentType: 'application/x-msdownload',
      });
    expect(badUpload.statusCode).toBe(400);
  });

  it('publishes announcement with PDF attachment and supports resident search & category filter', async () => {
    const pdfBytes = Buffer.from('%PDF-1.4\n%Visora Notice\n');
    const createRes = await request(app)
      .post('/api/v1/announcements')
      .set('Authorization', `Bearer ${adminToken}`)
      .field('title', 'Annual Maintenance Schedule 2027')
      .field('body', 'Please review the attached PDF for monthly maintenance dates.')
      .field('category', 'maintenance')
      .field('pinned', 'true')
      .attach('attachment', pdfBytes, {
        filename: 'maintenance-2027.pdf',
        contentType: 'application/pdf',
      });

    expect(createRes.statusCode).toBe(201);
    expect(createRes.body.data.attachments).toHaveLength(1);
    expect(createRes.body.data.attachments[0].name).toBe('maintenance-2027.pdf');
    expect(createRes.body.data.status).toBe('active');
    announcementId = createRes.body.data._id;

    // Resident searches by keyword and category
    const searchRes = await request(app)
      .get('/api/v1/announcements?search=Maintenance&category=maintenance')
      .set('Authorization', `Bearer ${residentToken}`);
    expect(searchRes.statusCode).toBe(200);
    expect(searchRes.body.data).toHaveLength(1);

    const noMatch = await request(app)
      .get('/api/v1/announcements?search=NonExistentNotice')
      .set('Authorization', `Bearer ${residentToken}`);
    expect(noMatch.statusCode).toBe(200);
    expect(noMatch.body.data).toHaveLength(0);
  });

  it('hides archived announcements from residents while keeping them visible to admins', async () => {
    // Resident cannot archive
    const resArchive = await request(app)
      .patch(`/api/v1/announcements/${announcementId}`)
      .set('Authorization', `Bearer ${residentToken}`)
      .send({ status: 'archived' });
    expect(resArchive.statusCode).toBe(403);

    // Admin archives
    const adminArchive = await request(app)
      .patch(`/api/v1/announcements/${announcementId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'archived' });
    expect(adminArchive.statusCode).toBe(200);
    expect(adminArchive.body.data.status).toBe('archived');

    // Resident only sees active announcements
    const resList = await request(app)
      .get('/api/v1/announcements?status=archived')
      .set('Authorization', `Bearer ${residentToken}`);
    expect(resList.statusCode).toBe(200);
    expect(resList.body.data).toHaveLength(0);

    // Admin can filter archived announcements
    const adminList = await request(app)
      .get('/api/v1/announcements?status=archived')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminList.statusCode).toBe(200);
    expect(adminList.body.data).toHaveLength(1);
  });
});
