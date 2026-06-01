import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app, loginDemo, resetBookings } from './helpers.js';
import { pool } from '../src/db/pool.js';
import { DEMO_USER } from './fixtures.js';

beforeAll(resetBookings);
afterAll(() => pool.end());

describe('authentication', () => {
  it('rejects a bad password with 401', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: DEMO_USER.email, password: 'wrong-password' });
    expect(res.status).toBe(401);
    expect(res.body.error).toBeTruthy();
  });

  it('sets a session cookie on successful login', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: DEMO_USER.email, password: DEMO_USER.password });
    expect(res.status).toBe(200);
    const cookies = res.headers['set-cookie'];
    expect(cookies).toBeDefined();
    expect(String(cookies)).toContain('holical.sid');
    expect(res.body.user.email).toBe(DEMO_USER.email);
    expect(res.body.user.password_hash).toBeUndefined();
  });

  it('/api/me returns 401 when unauthenticated', async () => {
    const res = await request(app).get('/api/me');
    expect(res.status).toBe(401);
  });

  it('/api/me returns the user when authenticated', async () => {
    const agent = await loginDemo();
    const res = await agent.get('/api/me');
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(DEMO_USER.email);
  });

  it('reports OIDC availability via /api/auth/config', async () => {
    const res = await request(app).get('/api/auth/config');
    expect(res.status).toBe(200);
    expect(typeof res.body.oidcEnabled).toBe('boolean');
  });
});
