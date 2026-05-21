const request = require('supertest');
const mongoose = require('mongoose');
const { app } = require('../server');
const User = require('../models/User');
const AlertEvent = require('../models/AlertEvent');
const Subscription = require('../models/Subscription');

let token = '';
let adminToken = '';
let createdAlertId = '';
let createdSubId = '';

const testUser = { name: 'Alert Tester', email: 'alerttester@example.com', password: 'pass1234' };
const adminUser = { name: 'Admin', email: 'admin_test@example.com', password: 'admin1234' };

beforeAll(async () => {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/geoalert_test');

  // Register and login regular user
  await request(app).post('/api/auth/register').send(testUser);
  const loginRes = await request(app).post('/api/auth/login').send({ email: testUser.email, password: testUser.password });
  token = loginRes.body.token;

  // Create and promote admin
  await request(app).post('/api/auth/register').send(adminUser);
  await User.findOneAndUpdate({ email: adminUser.email }, { role: 'admin' });
  const adminLogin = await request(app).post('/api/auth/login').send({ email: adminUser.email, password: adminUser.password });
  adminToken = adminLogin.body.token;

  // Set user location
  await request(app)
    .put('/api/users/location')
    .set('Authorization', `Bearer ${token}`)
    .send({ longitude: 77.5946, latitude: 12.9716, address: 'Bengaluru' });
});

afterAll(async () => {
  await User.deleteMany({ email: { $in: [testUser.email, adminUser.email] } });
  await AlertEvent.deleteMany({ triggeredBy: { $exists: true } });
  await Subscription.deleteMany({ userId: { $exists: true } });
  await mongoose.connection.close();
});

// ─── Subscriptions ───────────────────────────────────────────────
describe('Subscription API', () => {
  test('POST /api/subscriptions — creates subscription', async () => {
    const res = await request(app)
      .post('/api/subscriptions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        type: 'weather',
        radius: 5000,
        longitude: 77.5946,
        latitude: 12.9716,
        address: 'Bengaluru',
        frequency: 'realtime',
        name: 'Test Zone',
      });
    expect(res.statusCode).toBe(201);
    expect(res.body.subscription).toHaveProperty('_id');
    createdSubId = res.body.subscription._id;
  });

  test('POST /api/subscriptions — prevents duplicate type', async () => {
    const res = await request(app)
      .post('/api/subscriptions')
      .set('Authorization', `Bearer ${token}`)
      .send({ type: 'weather', radius: 3000, longitude: 77.5946, latitude: 12.9716 });
    expect(res.statusCode).toBe(409);
  });

  test('GET /api/subscriptions — lists user subscriptions', async () => {
    const res = await request(app)
      .get('/api/subscriptions')
      .set('Authorization', `Bearer ${token}`);
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body.subscriptions)).toBe(true);
    expect(res.body.subscriptions.length).toBeGreaterThan(0);
  });

  test('PUT /api/subscriptions/:id — updates radius', async () => {
    const res = await request(app)
      .put(`/api/subscriptions/${createdSubId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ radius: 8000 });
    expect(res.statusCode).toBe(200);
    expect(res.body.subscription.radius).toBe(8000);
  });

  test('DELETE /api/subscriptions/:id — removes subscription', async () => {
    const res = await request(app)
      .delete(`/api/subscriptions/${createdSubId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.statusCode).toBe(200);
  });

  test('GET /api/subscriptions — returns empty after delete', async () => {
    const res = await request(app)
      .get('/api/subscriptions')
      .set('Authorization', `Bearer ${token}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.subscriptions.length).toBe(0);
  });
});

// ─── Alerts ──────────────────────────────────────────────────────
describe('Alert API', () => {
  test('POST /api/alerts/trigger — admin can trigger alert', async () => {
    const res = await request(app)
      .post('/api/alerts/trigger')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        type: 'weather',
        severity: 'high',
        title: 'Test Rain Alert',
        message: 'Heavy rain incoming',
        longitude: 77.5946,
        latitude: 12.9716,
        radius: 10000,
        address: 'Bengaluru',
      });
    expect(res.statusCode).toBe(201);
    expect(res.body.alert).toHaveProperty('_id');
    createdAlertId = res.body.alert._id;
  });

  test('POST /api/alerts/trigger — regular user forbidden', async () => {
    const res = await request(app)
      .post('/api/alerts/trigger')
      .set('Authorization', `Bearer ${token}`)
      .send({ type: 'weather', severity: 'low', title: 'Test', message: 'x', longitude: 77.5946, latitude: 12.9716, radius: 1000 });
    expect(res.statusCode).toBe(403);
  });

  test('GET /api/alerts — returns active alerts', async () => {
    const res = await request(app)
      .get('/api/alerts')
      .set('Authorization', `Bearer ${token}`);
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body.alerts)).toBe(true);
  });

  test('GET /api/alerts/nearby — returns alerts near coordinates', async () => {
    const res = await request(app)
      .get('/api/alerts/nearby')
      .set('Authorization', `Bearer ${token}`)
      .query({ longitude: 77.5946, latitude: 12.9716, radius: 20000 });
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body.alerts)).toBe(true);
  });

  test('GET /api/alerts/:id — returns single alert', async () => {
    const res = await request(app)
      .get(`/api/alerts/${createdAlertId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.alert._id).toBe(createdAlertId);
  });

  test('GET /api/alerts/history — returns alert history', async () => {
    const res = await request(app)
      .get('/api/alerts/history')
      .set('Authorization', `Bearer ${token}`);
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body.alerts)).toBe(true);
  });

  test('GET /api/alerts/analytics — admin can view analytics', async () => {
    const res = await request(app)
      .get('/api/alerts/analytics')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.analytics).toHaveProperty('totalAlerts');
  });

  test('DELETE /api/alerts/:id — admin can deactivate alert', async () => {
    const res = await request(app)
      .delete(`/api/alerts/${createdAlertId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.alert.isActive).toBe(false);
  });
});

// ─── Admin ───────────────────────────────────────────────────────
describe('Admin API', () => {
  test('GET /api/admin/stats — admin gets system stats', async () => {
    const res = await request(app)
      .get('/api/admin/stats')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.stats).toHaveProperty('users');
    expect(res.body.stats).toHaveProperty('alerts');
  });

  test('GET /api/admin/users — admin lists all users', async () => {
    const res = await request(app)
      .get('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body.users)).toBe(true);
  });

  test('GET /api/admin/stats — regular user forbidden', async () => {
    const res = await request(app)
      .get('/api/admin/stats')
      .set('Authorization', `Bearer ${token}`);
    expect(res.statusCode).toBe(403);
  });

  test('POST /api/admin/broadcast — admin can broadcast', async () => {
    const res = await request(app)
      .post('/api/admin/broadcast')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Test Broadcast', message: 'Hello everyone', type: 'system', severity: 'low' });
    expect(res.statusCode).toBe(200);
  });
});
