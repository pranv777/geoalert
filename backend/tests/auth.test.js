const request = require('supertest');
const mongoose = require('mongoose');
const { app } = require('../server');
const User = require('../models/User');

beforeAll(async () => {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/geoalert_test');
});

afterAll(async () => {
  await User.deleteMany({ email: /testuser/ });
  await mongoose.connection.close();
});

describe('Auth API', () => {
  const testUser = {
    name: 'Test User',
    email: 'testuser@example.com',
    password: 'password123',
  };
  let token = '';

  test('POST /api/auth/register — creates a new user', async () => {
    const res = await request(app).post('/api/auth/register').send(testUser);
    expect(res.statusCode).toBe(201);
    expect(res.body).toHaveProperty('token');
    expect(res.body.user.email).toBe(testUser.email);
  });

  test('POST /api/auth/register — rejects duplicate email', async () => {
    const res = await request(app).post('/api/auth/register').send(testUser);
    expect(res.statusCode).toBe(409);
  });

  test('POST /api/auth/login — returns token on valid credentials', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: testUser.email,
      password: testUser.password,
    });
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('token');
    token = res.body.token;
  });

  test('POST /api/auth/login — rejects wrong password', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: testUser.email,
      password: 'wrongpassword',
    });
    expect(res.statusCode).toBe(401);
  });

  test('GET /api/auth/me — returns user with valid token', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.user.email).toBe(testUser.email);
  });

  test('GET /api/auth/me — rejects request without token', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.statusCode).toBe(401);
  });
});

describe('User API', () => {
  let token = '';

  beforeAll(async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'testuser@example.com',
      password: 'password123',
    });
    token = res.body.token;
  });

  test('PUT /api/users/location — updates location', async () => {
    const res = await request(app)
      .put('/api/users/location')
      .set('Authorization', `Bearer ${token}`)
      .send({ longitude: 77.5946, latitude: 12.9716, address: 'Bengaluru' });
    expect(res.statusCode).toBe(200);
    expect(res.body.user.location.coordinates).toEqual([77.5946, 12.9716]);
  });

  test('PUT /api/users/location — rejects invalid coords', async () => {
    const res = await request(app)
      .put('/api/users/location')
      .set('Authorization', `Bearer ${token}`)
      .send({ longitude: 999, latitude: 12.9716 });
    expect(res.statusCode).toBe(400);
  });
});
