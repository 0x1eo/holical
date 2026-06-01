import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import { app, loginDemo, resetBookings, leaveTypeId } from './helpers.js';
import { pool } from '../src/db/pool.js';
import { EMPLOYEE_USER } from './fixtures.js';

afterAll(() => pool.end());

describe('reports', () => {
  beforeEach(resetBookings);

  it('allowance report lists users with balances (JSON + CSV)', async () => {
    const admin = await loginDemo();
    const annual = await leaveTypeId('Annual Leave');
    await admin.post('/api/leaves').send({ leaveTypeId: annual, start: '2026-01-05', end: '2026-01-09' });

    const json = await admin.get('/api/reports/allowance?year=2026');
    expect(json.status).toBe(200);
    const demoRow = json.body.rows.find((r: any) => r.email === 'demo@holical.dev');
    expect(demoRow.used).toBe(5);
    expect(demoRow.remaining).toBe(17);

    const csv = await admin.get('/api/reports/allowance?year=2026&format=csv');
    expect(csv.status).toBe(200);
    expect(csv.type).toMatch(/csv/);
    expect(csv.text).toMatch(/name,email,department,allowance,used,remaining/);
  });

  it('leaves report returns bookings in range', async () => {
    const admin = await loginDemo();
    const annual = await leaveTypeId('Annual Leave');
    await admin.post('/api/leaves').send({ leaveTypeId: annual, start: '2026-02-02', end: '2026-02-06' });

    const res = await admin.get('/api/reports/leaves?start=2026-02-01&end=2026-02-28');
    expect(res.status).toBe(200);
    expect(res.body.rows.length).toBeGreaterThanOrEqual(1);
    expect(res.body.rows[0]).toHaveProperty('type', 'Annual Leave');
  });

  it('blocks non-admins from reports', async () => {
    const alice = request.agent(app);
    await alice.post('/api/auth/login').send({ email: EMPLOYEE_USER.email, password: EMPLOYEE_USER.password });
    const res = await alice.get('/api/reports/allowance');
    expect(res.status).toBe(403);
  });

  it('exposes the entity audit log to admins', async () => {
    const admin = await loginDemo();
    await admin.put('/api/company').send({ name: 'HoliCal Inc' });
    const res = await admin.get('/api/audit');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.audit)).toBe(true);
  });
});

describe('integration API (bearer token)', () => {
  it('rejects without a token, accepts with the generated one', async () => {
    const admin = await loginDemo();
    const gen = await admin.post('/api/company/integration-token');
    expect(gen.status).toBe(200);
    const token = gen.body.integration_api_token;
    expect(token).toBeTruthy();

    const noAuth = await request(app).get('/integration/v1/');
    expect(noAuth.status).toBe(401);

    const ok = await request(app)
      .get('/integration/v1/')
      .set('Authorization', `Bearer ${token}`);
    expect(ok.status).toBe(200);
    expect(ok.body.ok).toBe(true);

    const report = await request(app)
      .get('/integration/v1/report/allowance?year=2026')
      .set('Authorization', `Bearer ${token}`);
    expect(report.status).toBe(200);
    expect(Array.isArray(report.body.rows)).toBe(true);

    // cleanup
    await admin.delete('/api/company/integration-token');
  });
});
