import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import type { Express } from 'express';
import { pool } from '../src/db/pool.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

let app: Express;

beforeAll(async () => {
  // Point the SPA at a built-fixture directory before constructing the app.
  process.env.CLIENT_DIST = path.join(__dirname, 'fixtures', 'dist');
  const { createApp } = await import('../src/app.js');
  app = createApp();
});

afterAll(() => pool.end());

describe('SPA serving + client-route fallback', () => {
  it('serves the SPA shell at /', async () => {
    const res = await request(app).get('/');
    expect(res.status).toBe(200);
    expect(res.type).toBe('text/html');
    expect(res.text).toContain('data-spa-fixture');
  });

  it('falls back to index.html for client routes (deep link / refresh)', async () => {
    for (const route of ['/login', '/book', '/calendar/2026']) {
      const res = await request(app).get(route);
      expect(res.status, route).toBe(200);
      expect(res.type, route).toBe('text/html');
      expect(res.text, route).toContain('data-spa-fixture');
    }
  });

  it('does NOT serve the SPA for /api routes (JSON 404)', async () => {
    const res = await request(app).get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.type).toMatch(/json/);
  });

  it('still 401s API auth checks rather than returning HTML', async () => {
    const res = await request(app).get('/api/me');
    expect(res.status).toBe(401);
    expect(res.type).toMatch(/json/);
  });
});
