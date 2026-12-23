
const { after, before, beforeEach, test } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const request = require('supertest');

process.env.NODE_ENV = 'test';

const app = require('../server');
const Session = require('../models/Session');
const Task = require('../models/Task');
const User = require('../models/User');

const ORIGIN = 'http://localhost:5173';
const PASSWORD = 'correct horse battery staple';

let mongoServer;
let userCounter = 0;

before(async () => {
  mongoServer = await MongoMemoryServer.create({
    binary: {
      version: '7.0.14',
    },
  });

  await mongoose.connect(mongoServer.getUri());

  await Promise.all([
    Session.init(),
    Task.init(),
    User.init(),
  ]);
});

beforeEach(async () => {
  userCounter = 0;

  await Promise.all([
    Task.deleteMany({}),
    Session.deleteMany({}),
    User.deleteMany({}),
  ]);
});

after(async () => {
  await mongoose.disconnect();

  if (mongoServer) {
    await mongoServer.stop();
  }
});

// Register a user and return an authenticated API client.
async function register(email = `person${++userCounter}@example.com`) {
  const response = await request(app)
    .post('/api/auth/register')
    .set('Origin', ORIGIN)
    .send({
      email,
      password: PASSWORD,
    });

  assert.equal(response.status, 201);
  assert.equal(response.body.user.email, email.toLowerCase());
  assert.equal(response.body.user.passwordHash, undefined);
  assert.equal(typeof response.body.token, 'string');
  assert.ok(response.body.token.length > 0);

  const token = response.body.token;

  function authenticated(method, path) {
    return request(app)
      [method](path)
      .set('Authorization', `Bearer ${token}`)
      .set('Origin', ORIGIN);
  }

  return {
    get: (path) => authenticated('get', path),
    post: (path) => authenticated('post', path),
    patch: (path) => authenticated('patch', path),
    delete: (path) => authenticated('delete', path),
  };
}

test('health endpoint reports the application status', async () => {
  const response = await request(app).get('/api/health');

  assert.equal(response.status, 200);
  assert.equal(response.body.status, 'ok');
  assert.equal(response.body.database, 'connected');
});

test('protects tasks and accepts registration, login, and logout', async () => {
  const unauthenticated = await request(app).get('/api/tasks');

  assert.equal(unauthenticated.status, 401);

  const client = await register('person@example.com');

  const currentUser = await client.get('/api/auth/me');

  assert.equal(currentUser.status, 200);
  assert.equal(currentUser.body.user.email, 'person@example.com');

  const loggedOut = await client.post('/api/auth/logout');

  assert.equal(loggedOut.status, 204);
  assert.equal((await client.get('/api/auth/me')).status, 401);

  const login = await request(app)
    .post('/api/auth/login')
    .set('Origin', ORIGIN)
    .send({
      email: 'person@example.com',
      password: PASSWORD,
    });

  assert.equal(login.status, 200);
  assert.equal(login.body.user.email, 'person@example.com');
  assert.equal(typeof login.body.token, 'string');

  const authenticatedAfterLogin = await request(app)
    .get('/api/auth/me')
    .set('Authorization', `Bearer ${login.body.token}`);

  assert.equal(authenticatedAfterLogin.status, 200);
});

test('rejects invalid credentials and duplicate registration', async () => {
  await register('person@example.com');

  const duplicate = await request(app)
    .post('/api/auth/register')
    .set('Origin', ORIGIN)
    .send({
      email: 'PERSON@example.com',
      password: PASSWORD,
    });

  assert.equal(duplicate.status, 409);

  const invalidPassword = await request(app)
    .post('/api/auth/register')
    .set('Origin', ORIGIN)
    .send({
      email: 'other@example.com',
      password: 'short',
    });

  assert.equal(invalidPassword.status, 400);

  const wrongPassword = await request(app)
    .post('/api/auth/login')
    .set('Origin', ORIGIN)
    .send({
      email: 'person@example.com',
      password: 'incorrect password',
    });

  assert.equal(wrongPassword.status, 401);
});

test('creates tasks with the default status and validates titles', async () => {
  const client = await register();

  const response = await client
    .post('/api/tasks')
    .send({
      title: '  Prepare assessment  ',
    });

  assert.equal(response.status, 201);
  assert.equal(response.body.title, 'Prepare assessment');
  assert.equal(response.body.status, 'Pending');

  const emptyTitle = await client
    .post('/api/tasks')
    .send({
      title: '   ',
    });

  assert.equal(emptyTitle.status, 400);

  const longTitle = await client
    .post('/api/tasks')
    .send({
      title: 'x'.repeat(201),
    });

  assert.equal(longTitle.status, 400);
});

test('isolates task lists and mutations by user', async () => {
  const owner = await register('owner@example.com');
  const otherUser = await register('other@example.com');

  const created = await owner
    .post('/api/tasks')
    .send({
      title: 'Private task',
    });

  assert.equal(created.status, 201);

  const otherTasks = await otherUser.get('/api/tasks');

  assert.equal(otherTasks.status, 200);
  assert.equal(otherTasks.body.tasks.length, 0);

  const update = await otherUser
    .patch(`/api/tasks/${created.body._id}`)
    .send({
      status: 'Completed',
    });

  assert.equal(update.status, 404);

  const deletion = await otherUser.delete(
    `/api/tasks/${created.body._id}`
  );

  assert.equal(deletion.status, 404);

  const ownerTasks = await owner.get('/api/tasks');

  assert.equal(ownerTasks.body.tasks.length, 1);
});

test('updates and deletes an owned task', async () => {
  const client = await register();

  const created = await client
    .post('/api/tasks')
    .send({
      title: 'Test task',
    });

  assert.equal(created.status, 201);

  const updated = await client
    .patch(`/api/tasks/${created.body._id}`)
    .send({
      status: 'Completed',
    });

  assert.equal(updated.status, 200);
  assert.equal(updated.body.status, 'Completed');

  const deleted = await client.delete(
    `/api/tasks/${created.body._id}`
  );

  assert.equal(deleted.status, 200);
  assert.equal(await Task.countDocuments(), 0);
});

test('rejects invalid status, IDs, and cross-origin mutations', async () => {
  const client = await register();

  const invalidStatus = await client
    .patch('/api/tasks/507f1f77bcf86cd799439011')
    .send({
      status: 'Blocked',
    });

  assert.equal(invalidStatus.status, 400);
  assert.match(invalidStatus.body.message, /invalid status/i);

  const invalidId = await client.delete('/api/tasks/not-an-id');

  assert.equal(invalidId.status, 400);

  const invalidOrigin = await request(app)
    .post('/api/auth/logout')
    .set('Origin', 'https://attacker.example');

  assert.equal(invalidOrigin.status, 403);
});

test('allows non-browser clients that do not send an Origin header', async () => {
  const response = await request(app)
    .post('/api/auth/register')
    .send({
      email: 'api-client@example.com',
      password: PASSWORD,
    });

  assert.equal(response.status, 201);
});

test('returns pagination metadata and rejects invalid pagination', async () => {
  const client = await register();

  const user = await User.findOne();

  await Task.create([
    {
      title: 'One',
      owner: user._id,
    },
    {
      title: 'Two',
      owner: user._id,
      status: 'Completed',
    },
  ]);

  const response = await client.get('/api/tasks?page=1&limit=1');

  assert.equal(response.status, 200);
  assert.equal(response.body.tasks.length, 1);
  assert.equal(response.body.pagination.total, 2);
  assert.equal(response.body.pagination.totalPages, 2);
  assert.equal(response.body.counts.Pending, 1);
  assert.equal(response.body.counts.Completed, 1);

  const filtered = await client.get(
    '/api/tasks?page=1&limit=10&status=Completed'
  );

  assert.equal(filtered.body.tasks.length, 1);
  assert.equal(filtered.body.pagination.total, 1);

  const invalid = await client.get('/api/tasks?page=0&limit=10');

  assert.equal(invalid.status, 400);

  const invalidStatus = await client.get('/api/tasks?status=Blocked');

  assert.equal(invalidStatus.status, 400);
});

test('returns 404 for unknown routes', async () => {
  const response = await request(app).get('/api/unknown');

  assert.equal(response.status, 404);
});
