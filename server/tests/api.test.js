import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../src/app.js';
import Project from '../src/models/Project.js';
import Endpoint from '../src/models/Endpoint.js';
import RequestLog from '../src/models/RequestLog.js';
import { JWT_SECRET } from '../src/middleware/auth.js';

process.env.JWT_SECRET = 'test-secret-'.repeat(4);
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/mockforge_test';

const api = () => request(app);

async function register(name, email, password = 'password123') {
  return api().post('/api/auth/register').send({ name, email, password });
}

describe('MockForge API', () => {
  const owner = {};
  const other = {};
  let projectId;
  let publicKey;
  let endpointId;

  before(async () => {
    await mongoose.connect(process.env.MONGO_URI);
    await mongoose.connection.dropDatabase();
  });

  test('does not use a built-in JWT signing secret', () => {
    const configuredSecret = process.env.JWT_SECRET;
    delete process.env.JWT_SECRET;
    try {
      assert.throws(() => JWT_SECRET(), /JWT_SECRET must be set/);
      process.env.JWT_SECRET = 'too-short';
      assert.throws(() => JWT_SECRET(), /at least 32 bytes/);
    } finally {
      process.env.JWT_SECRET = configuredSecret;
    }
  });

  after(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  describe('Health check', () => {
    test('reports the API and database as ready', async () => {
      const res = await api().get('/api/health');
      assert.equal(res.status, 200);
      assert.deepEqual(res.body, { status: 'ok', database: 'connected' });
      assert.equal(res.headers['x-content-type-options'], 'nosniff');
    });

    test('allows only the configured browser origin', async () => {
      const allowed = await api()
        .get('/api/health')
        .set('Origin', 'http://127.0.0.1:5173');
      assert.equal(allowed.headers['access-control-allow-origin'], 'http://127.0.0.1:5173');

      const denied = await api().get('/api/health').set('Origin', 'https://untrusted.example');
      assert.equal(denied.headers['access-control-allow-origin'], undefined);
    });

    test('reports unavailable when MongoDB is disconnected', async () => {
      await mongoose.disconnect();
      try {
        const res = await api().get('/api/health');
        assert.equal(res.status, 503);
        assert.deepEqual(res.body, { status: 'unavailable', database: 'disconnected' });
      } finally {
        await mongoose.connect(process.env.MONGO_URI);
      }
    });
  });

  describe('Auth', () => {
    test('registers a user and hides the password', async () => {
      const res = await register('Yash Chaudhary', 'yash@example.com');
      assert.equal(res.status, 201);
      assert.ok(res.body.token);
      assert.equal(res.body.user.email, 'yash@example.com');
      assert.equal(res.body.user.password, undefined);
      owner.token = res.body.token;
    });

    test('rejects a duplicate email', async () => {
      const res = await register('Another User', 'yash@example.com');
      assert.equal(res.status, 409);
    });

    test('rejects invalid input', async () => {
      const res = await api()
        .post('/api/auth/register')
        .send({ name: 'A', email: 'not-an-email', password: '123' });
      assert.equal(res.status, 400);
      assert.ok(res.body.details.length >= 3);
    });

    test('logs in with correct credentials', async () => {
      const res = await api()
        .post('/api/auth/login')
        .send({ email: 'yash@example.com', password: 'password123' });
      assert.equal(res.status, 200);
      assert.ok(res.body.token);
    });

    test('rejects a wrong password', async () => {
      const res = await api()
        .post('/api/auth/login')
        .send({ email: 'yash@example.com', password: 'wrong-password' });
      assert.equal(res.status, 401);
    });

    test('protects /me without a token', async () => {
      const res = await api().get('/api/auth/me');
      assert.equal(res.status, 401);
    });

    test('returns the current user with a token', async () => {
      const res = await api().get('/api/auth/me').set('Authorization', `Bearer ${owner.token}`);
      assert.equal(res.status, 200);
      assert.equal(res.body.user.name, 'Yash Chaudhary');
    });

    test('registers a second user', async () => {
      const res = await register('Riya Sharma', 'riya@example.com');
      assert.equal(res.status, 201);
      other.token = res.body.token;
    });
  });

  describe('Projects', () => {
    test('requires login', async () => {
      const res = await api().get('/api/projects');
      assert.equal(res.status, 401);
    });

    test('creates a project with a public key', async () => {
      const res = await api()
        .post('/api/projects')
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ name: 'My First API', description: 'User service mocks' });

      assert.equal(res.status, 201);
      assert.equal(res.body.project.name, 'My First API');
      assert.match(res.body.project.publicKey, /^[a-f0-9]{16}$/);
      projectId = res.body.project._id;
      publicKey = res.body.project.publicKey;
    });

    test('rejects a duplicate project name for the same owner', async () => {
      const res = await api()
        .post('/api/projects')
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ name: 'My First API' });
      assert.equal(res.status, 409);
    });

    test('rejects an empty project name', async () => {
      const res = await api()
        .post('/api/projects')
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ name: ' ' });
      assert.equal(res.status, 400);
    });

    test('lists only the user projects with endpoint counts', async () => {
      const mine = await api().get('/api/projects').set('Authorization', `Bearer ${owner.token}`);
      assert.equal(mine.status, 200);
      assert.equal(mine.body.projects.length, 1);
      assert.equal(mine.body.projects[0].endpointCount, 0);

      const theirs = await api()
        .get('/api/projects')
        .set('Authorization', `Bearer ${other.token}`);
      assert.equal(theirs.body.projects.length, 0);
    });

    test('blocks another user from reading, editing and deleting the project', async () => {
      const getRes = await api()
        .get(`/api/projects/${projectId}`)
        .set('Authorization', `Bearer ${other.token}`);
      assert.equal(getRes.status, 403);

      const patchRes = await api()
        .patch(`/api/projects/${projectId}`)
        .set('Authorization', `Bearer ${other.token}`)
        .send({ name: 'Stolen' });
      assert.equal(patchRes.status, 403);

      const deleteRes = await api()
        .delete(`/api/projects/${projectId}`)
        .set('Authorization', `Bearer ${other.token}`);
      assert.equal(deleteRes.status, 403);

      const listRes = await api()
        .get(`/api/projects/${projectId}/endpoints`)
        .set('Authorization', `Bearer ${other.token}`);
      assert.equal(listRes.status, 403);
    });

    test('updates the project name and description', async () => {
      const res = await api()
        .patch(`/api/projects/${projectId}`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ name: 'User Service Mocks', description: 'Updated' });
      assert.equal(res.status, 200);
      assert.equal(res.body.project.name, 'User Service Mocks');
    });

    test('returns 404 for an unknown project and 400 for a bad id', async () => {
      const missing = await api()
        .get(`/api/projects/${new mongoose.Types.ObjectId()}`)
        .set('Authorization', `Bearer ${owner.token}`);
      assert.equal(missing.status, 404);

      const bad = await api()
        .get('/api/projects/not-an-id')
        .set('Authorization', `Bearer ${owner.token}`);
      assert.equal(bad.status, 400);
    });
  });

  describe('Endpoints', () => {
    test('creates an endpoint with defaults', async () => {
      const res = await api()
        .post(`/api/projects/${projectId}/endpoints`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ method: 'get', path: '/users' });

      assert.equal(res.status, 201);
      assert.equal(res.body.endpoint.method, 'GET');
      assert.equal(res.body.endpoint.path, '/users');
      assert.equal(res.body.endpoint.statusCode, 200);
      assert.deepEqual(res.body.endpoint.responseBody, {});
      endpointId = res.body.endpoint._id;
    });

    test('removes trailing slashes and saves a full response', async () => {
      const res = await api()
        .post(`/api/projects/${projectId}/endpoints`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({
          method: 'POST',
          path: '/users/',
          statusCode: 201,
          responseBody: { id: 1, name: 'Ada' },
        });

      assert.equal(res.status, 201);
      assert.equal(res.body.endpoint.path, '/users');
      assert.equal(res.body.endpoint.statusCode, 201);
    });

    test('rejects an invalid method', async () => {
      const res = await api()
        .post(`/api/projects/${projectId}/endpoints`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ method: 'FETCH', path: '/x' });
      assert.equal(res.status, 400);
    });

    test('rejects a path without a leading slash or with spaces', async () => {
      const noSlash = await api()
        .post(`/api/projects/${projectId}/endpoints`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ method: 'GET', path: 'users' });
      assert.equal(noSlash.status, 400);

      const withSpace = await api()
        .post(`/api/projects/${projectId}/endpoints`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ method: 'GET', path: '/my users' });
      assert.equal(withSpace.status, 400);
    });

    test('rejects a status code outside 100 to 599', async () => {
      const res = await api()
        .post(`/api/projects/${projectId}/endpoints`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ method: 'GET', path: '/bad', statusCode: 999 });
      assert.equal(res.status, 400);
    });

    test('rejects a duplicate method and path in the same project', async () => {
      const res = await api()
        .post(`/api/projects/${projectId}/endpoints`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ method: 'GET', path: '/users' });
      assert.equal(res.status, 409);
    });

    test('blocks another user from adding an endpoint', async () => {
      const res = await api()
        .post(`/api/projects/${projectId}/endpoints`)
        .set('Authorization', `Bearer ${other.token}`)
        .send({ method: 'GET', path: '/hack' });
      assert.equal(res.status, 403);
    });

    test('lists endpoints and updates counts on the project', async () => {
      const list = await api()
        .get(`/api/projects/${projectId}/endpoints`)
        .set('Authorization', `Bearer ${owner.token}`);
      assert.equal(list.status, 200);
      assert.equal(list.body.endpoints.length, 2);

      const project = await api()
        .get(`/api/projects/${projectId}`)
        .set('Authorization', `Bearer ${owner.token}`);
      assert.equal(project.body.project.endpointCount, 2);
    });

    test('updates an endpoint and its response body', async () => {
      const res = await api()
        .patch(`/api/endpoints/${endpointId}`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ statusCode: 200, responseBody: [{ id: 1, name: 'Ada' }] });

      assert.equal(res.status, 200);
      assert.deepEqual(res.body.endpoint.responseBody, [{ id: 1, name: 'Ada' }]);
    });

    test('rejects an empty update', async () => {
      const res = await api()
        .patch(`/api/endpoints/${endpointId}`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({});
      assert.equal(res.status, 400);
    });

    test('blocks another user from editing or deleting an endpoint', async () => {
      const patchRes = await api()
        .patch(`/api/endpoints/${endpointId}`)
        .set('Authorization', `Bearer ${other.token}`)
        .send({ statusCode: 500 });
      assert.equal(patchRes.status, 403);

      const deleteRes = await api()
        .delete(`/api/endpoints/${endpointId}`)
        .set('Authorization', `Bearer ${other.token}`);
      assert.equal(deleteRes.status, 403);
    });

    test('creates, then deletes an extra endpoint', async () => {
      const created = await api()
        .post(`/api/projects/${projectId}/endpoints`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ method: 'DELETE', path: '/users/:id', statusCode: 204 });
      assert.equal(created.status, 201);

      const del = await api()
        .delete(`/api/endpoints/${created.body.endpoint._id}`)
        .set('Authorization', `Bearer ${owner.token}`);
      assert.equal(del.status, 200);

      const after = await api()
        .delete(`/api/endpoints/${created.body.endpoint._id}`)
        .set('Authorization', `Bearer ${owner.token}`);
      assert.equal(after.status, 404);
    });
  });

  describe('Public mock route', () => {
    test('returns the saved status and body for a GET', async () => {
      const res = await api().get(`/mock/${publicKey}/users`);
      assert.equal(res.status, 200);
      assert.deepEqual(res.body, [{ id: 1, name: 'Ada' }]);
    });

    test('matches POST with a JSON body and ignores the query string', async () => {
      const res = await api()
        .post(`/mock/${publicKey}/users?debug=1`)
        .send({ name: 'Grace' });
      assert.equal(res.status, 201);
      assert.deepEqual(res.body, { id: 1, name: 'Ada' });
    });

    test('matches the root path when no path is given', async () => {
      const created = await api()
        .post(`/api/projects/${projectId}/endpoints`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ method: 'GET', path: '/', responseBody: { ok: true } });
      assert.equal(created.status, 201);

      const res = await api().get(`/mock/${publicKey}/`);
      assert.equal(res.status, 200);
      assert.deepEqual(res.body, { ok: true });
    });

    test('returns JSON 404 when no endpoint matches', async () => {
      const res = await api().get(`/mock/${publicKey}/missing`);
      assert.equal(res.status, 404);
      assert.match(res.body.error, /No mock endpoint for GET \/missing/);

      const wrongMethod = await api().put(`/mock/${publicKey}/users`);
      assert.equal(wrongMethod.status, 404);
    });

    test('returns 404 for an unknown public key', async () => {
      const res = await api().get('/mock/doesnotexist/users');
      assert.equal(res.status, 404);
      assert.equal(res.body.error, 'Mock project not found');
    });

    test('returns 400 for a broken JSON body', async () => {
      const res = await api()
        .post(`/mock/${publicKey}/users`)
        .set('Content-Type', 'application/json')
        .send('{"name": ');
      assert.equal(res.status, 400);
      assert.equal(res.body.error, 'Request body must be valid JSON');
    });

    test('saves a log for hits and misses, newest first', async () => {
      const res = await api()
        .get(`/api/projects/${projectId}/logs`)
        .set('Authorization', `Bearer ${owner.token}`);

      assert.equal(res.status, 200);
      const logs = res.body.logs;
      assert.ok(logs.length >= 5);

      // newest first: the broken JSON request is not logged, the last miss on /missing was
      const hit = logs.find((log) => log.method === 'POST' && log.path === '/users');
      assert.equal(hit.statusCode, 201);
      assert.equal(typeof hit.durationMs, 'number');

      const miss = logs.find((log) => log.method === 'GET' && log.path === '/missing');
      assert.equal(miss.statusCode, 404);
      assert.equal(miss.endpoint, null);

      assert.ok(new Date(logs[0].createdAt) >= new Date(logs[1].createdAt));
    });

    test('blocks another user from reading or clearing logs', async () => {
      const getRes = await api()
        .get(`/api/projects/${projectId}/logs`)
        .set('Authorization', `Bearer ${other.token}`);
      assert.equal(getRes.status, 403);

      const delRes = await api()
        .delete(`/api/projects/${projectId}/logs`)
        .set('Authorization', `Bearer ${other.token}`);
      assert.equal(delRes.status, 403);
    });

    test('clears the logs', async () => {
      const res = await api()
        .delete(`/api/projects/${projectId}/logs`)
        .set('Authorization', `Bearer ${owner.token}`);
      assert.equal(res.status, 200);

      const list = await api()
        .get(`/api/projects/${projectId}/logs`)
        .set('Authorization', `Bearer ${owner.token}`);
      assert.equal(list.body.logs.length, 0);
    });

    test('returns 404 after deleting an endpoint', async () => {
      const del = await api()
        .delete(`/api/endpoints/${endpointId}`)
        .set('Authorization', `Bearer ${owner.token}`);
      assert.equal(del.status, 200);

      const res = await api().get(`/mock/${publicKey}/users`);
      assert.equal(res.status, 404);
    });
  });

  describe('Production protections', () => {
    test('rate-limits authentication attempts', async () => {
      for (let i = 0; i < 4; i += 1) {
        const res = await api().post('/api/auth/login').send({ email: 'bad', password: 'bad' });
        assert.equal(res.status, 400);
      }

      const limited = await api()
        .post('/api/auth/login')
        .send({ email: 'bad', password: 'bad' });
      assert.equal(limited.status, 429);
      assert.equal(limited.body.error, 'Too many requests. Please try again later.');
    });

    test('expires request logs after the configured retention period', () => {
      const ttlIndex = RequestLog.schema
        .indexes()
        .find(([keys]) => keys.createdAt === 1);
      assert.equal(ttlIndex?.[1].expireAfterSeconds, 30 * 24 * 60 * 60);
    });
  });

  describe('Deletion and cleanup', () => {
    test('deleting a project removes its endpoints and logs', async () => {
      await api().get(`/mock/${publicKey}/users`); // creates one log

      const res = await api()
        .delete(`/api/projects/${projectId}`)
        .set('Authorization', `Bearer ${owner.token}`);
      assert.equal(res.status, 200);

      assert.equal(await Endpoint.countDocuments({ project: projectId }), 0);
      assert.equal(await RequestLog.countDocuments({ project: projectId }), 0);
      assert.equal(await Project.countDocuments({ _id: projectId }), 0);

      const mock = await api().get(`/mock/${publicKey}/users`);
      assert.equal(mock.status, 404);
    });

    test('returns 404 for an unknown API route', async () => {
      const res = await api().get('/api/does-not-exist');
      assert.equal(res.status, 404);
    });
  });
});
