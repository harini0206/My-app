const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

const app = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');

let mongoServer;
let adminToken;
let guardToken;
let resident1Token;
let resident2Token;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());

  const adminRes = await request(app).post('/api/v1/auth/register').send({
    name: 'Admin Search',
    email: 'admin.srch@visora.app',
    password: 'Visora@Strong1',
    role: 'admin',
  });
  adminToken = adminRes.body.token;

  const guardRes = await request(app).post('/api/v1/auth/register').send({
    name: 'Guard Search',
    email: 'guard.srch@visora.app',
    password: 'Visora@Strong1',
    role: 'guard',
    unitNumber: 'GATE-1',
  });
  guardToken = guardRes.body.token;

  const r1 = await request(app).post('/api/v1/auth/register').send({
    name: 'Aarav Search',
    email: 'aarav.srch@visora.app',
    password: 'Visora@Strong1',
    role: 'resident',
    unitNumber: 'A-402',
    block: 'Block A',
  });
  resident1Token = r1.body.token;

  const r2 = await request(app).post('/api/v1/auth/register').send({
    name: 'Diya Search',
    email: 'diya.srch@visora.app',
    password: 'Visora@Strong1',
    role: 'resident',
    unitNumber: 'B-101',
    block: 'Block B',
  });
  resident2Token = r2.body.token;

  await request(app)
    .post('/api/v1/visitors')
    .set('Authorization', `Bearer ${resident1Token}`)
    .send({
      visitorName: 'Rohan [VIP]+Guest',
      visitorPhone: '+91 98111 11111',
      purpose: 'guest',
      unitNumber: 'A-402',
    });

  await request(app)
    .post('/api/v1/visitors')
    .set('Authorization', `Bearer ${resident2Token}`)
    .send({
      visitorName: 'Private Guest B101',
      visitorPhone: '+91 98222 22222',
      purpose: 'guest',
      unitNumber: 'B-101',
    });

  await request(app)
    .post('/api/v1/announcements')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      title: 'Rohan Gate Maintenance Notice',
      body: 'Scheduled gate check on Sunday.',
      category: 'maintenance',
    });

  await request(app)
    .post('/api/v1/complaints')
    .set('Authorization', `Bearer ${resident2Token}`)
    .send({
      title: 'Secret Complaint B101',
      description: 'Private issue in unit B-101.',
      category: 'maintenance',
    });

  await request(app)
    .post('/api/v1/incidents')
    .set('Authorization', `Bearer ${guardToken}`)
    .send({
      title: 'Rohan Tailgating Alert',
      description: 'Unverified scooter at Main Gate.',
      category: 'unauthorized_entry',
      severity: 'high',
    });
}, 120000);

afterAll(async () => {
  await disconnectDB();
  if (mongoServer) {
    await mongoServer.stop();
  }
}, 30000);

describe('Global Search, Suggestions, Permissions & Edge-Case Tests', () => {
  it('handles empty search with default suggestions and zero results', async () => {
    const res = await request(app)
      .get('/api/v1/search?q=')
      .set('Authorization', `Bearer ${resident1Token}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.data).toEqual([]);
    expect(res.body.suggestions.length).toBeGreaterThan(0);

    const suggRes = await request(app)
      .get('/api/v1/search/suggestions?q=Rohan')
      .set('Authorization', `Bearer ${resident1Token}`);
    expect(suggRes.statusCode).toBe(200);
    expect(suggRes.body.data.length).toBeGreaterThan(0);
  });

  it('safely handles special regex characters without crashing', async () => {
    const specialQuery = encodeURIComponent('[VIP]+Guest.*+?^${}()|\\');
    const res = await request(app)
      .get(`/api/v1/search?q=${specialQuery}`)
      .set('Authorization', `Bearer ${resident1Token}`);
    expect(res.statusCode).toBe(200);

    const literalBracket = encodeURIComponent('[VIP]+Guest');
    const matchRes = await request(app)
      .get(`/api/v1/search?q=${literalBracket}`)
      .set('Authorization', `Bearer ${resident1Token}`);
    expect(matchRes.statusCode).toBe(200);
    expect(matchRes.body.data).toHaveLength(1);
    expect(matchRes.body.data[0].module).toBe('visitors');
  });

  it('enforces role-based module restrictions (403) and cross-resident privacy', async () => {
    // Resident cannot search security incidents
    const resInc = await request(app)
      .get('/api/v1/search?q=Rohan&module=incidents')
      .set('Authorization', `Bearer ${resident1Token}`);
    expect(resInc.statusCode).toBe(403);

    // Guard cannot search resident directory or complaints
    const guardRes = await request(app)
      .get('/api/v1/search?q=Aarav&module=residents')
      .set('Authorization', `Bearer ${guardToken}`);
    expect(guardRes.statusCode).toBe(403);

    const guardCmp = await request(app)
      .get('/api/v1/search?q=Secret&module=complaints')
      .set('Authorization', `Bearer ${guardToken}`);
    expect(guardCmp.statusCode).toBe(403);

    // Resident 1 cannot see Resident 2's private visitor or complaint
    const r1Search = await request(app)
      .get('/api/v1/search?q=B101')
      .set('Authorization', `Bearer ${resident1Token}`);
    expect(r1Search.statusCode).toBe(200);
    expect(r1Search.body.data).toHaveLength(0);
  });

  it('supports sorting and pagination across authorized modules for Admin', async () => {
    const page1 = await request(app)
      .get('/api/v1/search?q=Rohan&sortBy=title&page=1&limit=2')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(page1.statusCode).toBe(200);
    expect(page1.body.pagination.total).toBe(3); // visitor, announcement, incident
    expect(page1.body.data).toHaveLength(2);
    expect(page1.body.pagination.hasNextPage).toBe(true);

    const page2 = await request(app)
      .get('/api/v1/search?q=Rohan&sortBy=title&page=2&limit=2')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(page2.statusCode).toBe(200);
    expect(page2.body.data).toHaveLength(1);
    expect(page2.body.pagination.hasPrevPage).toBe(true);
  });

  it('rejects invalid module, sortBy, page, and limit with 400', async () => {
    const invalidUrls = [
      '/api/v1/search?q=test&module=invalid_mod',
      '/api/v1/search?q=test&sortBy=invalid_sort',
      '/api/v1/search?q=test&page=0',
      '/api/v1/search?q=test&limit=100',
    ];
    for (const url of invalidUrls) {
      const res = await request(app)
        .get(url)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.statusCode).toBe(400);
    }
  });
});
