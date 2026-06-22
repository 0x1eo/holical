import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import { app, loginDemo, leaveTypeId } from './helpers.js';
import { pool, query } from '../src/db/pool.js';
import { EMPLOYEE_USER } from './fixtures.js';

afterAll(() => pool.end());

async function emailCount(): Promise<number> {
  const { rows } = await query<{ c: string }>('SELECT COUNT(*) AS c FROM email_audit');
  return Number(rows[0].c);
}

describe('email notifications (recorded to email_audit)', () => {
  beforeEach(async () => {
    await query('TRUNCATE leaves RESTART IDENTITY');
    await query('TRUNCATE email_audit RESTART IDENTITY');
  });

  it('records requester + approver emails on a pending request', async () => {
    const alice = request.agent(app);
    await alice.post('/api/auth/login').send({ email: EMPLOYEE_USER.email, password: EMPLOYEE_USER.password });
    const annual = await leaveTypeId('Annual Leave');
    const res = await alice
      .post('/api/leaves')
      .send({ leaveTypeId: annual, start: '2026-07-06', end: '2026-07-10' });
    expect(res.status).toBe(201);

    // requester confirmation + at least one approver (demo is boss of Engineering)
    expect(await emailCount()).toBeGreaterThanOrEqual(2);
    const { rows } = await query<{ email: string; subject: string }>(
      'SELECT email, subject FROM email_audit ORDER BY id',
    );
    expect(rows.some((r) => r.email === EMPLOYEE_USER.email)).toBe(true);
    expect(rows.some((r) => r.email === 'demo@holical.dev')).toBe(true);
  });

  it('emails the requester when a decision is made', async () => {
    const alice = request.agent(app);
    await alice.post('/api/auth/login').send({ email: EMPLOYEE_USER.email, password: EMPLOYEE_USER.password });
    const annual = await leaveTypeId('Annual Leave');
    const booked = await alice
      .post('/api/leaves')
      .send({ leaveTypeId: annual, start: '2026-07-06', end: '2026-07-10' });

    await query('TRUNCATE email_audit RESTART IDENTITY');
    const admin = await loginDemo();
    await admin.post(`/api/leaves/${booked.body.leave.id}/approve`).send({});

    const { rows } = await query<{ email: string; subject: string }>(
      'SELECT email, subject FROM email_audit',
    );
    expect(rows.some((r) => r.email === EMPLOYEE_USER.email && /approved/i.test(r.subject))).toBe(true);
  });

  it('sends (records) a test email to the demo admin from settings', async () => {
    const admin = await loginDemo();
    await query('TRUNCATE email_audit RESTART IDENTITY');
    const res = await admin.post('/api/company/test-email').send({});
    expect(res.status).toBe(200);
    expect(res.body.to).toBe('demo@holical.dev');
    // No SMTP_URL in tests, so it is logged but not delivered.
    expect(res.body.delivered).toBe(false);
    const { rows } = await query<{ email: string; subject: string }>(
      'SELECT email, subject FROM email_audit',
    );
    expect(rows.some((r) => r.email === 'demo@holical.dev' && /test email/i.test(r.subject))).toBe(true);
  });

  it('rejects a test email from a non-admin', async () => {
    const alice = request.agent(app);
    await alice.post('/api/auth/login').send({ email: EMPLOYEE_USER.email, password: EMPLOYEE_USER.password });
    const res = await alice.post('/api/company/test-email').send({});
    expect(res.status).toBe(403);
  });

  it('sends an onboarding email when an admin creates a user', async () => {
    const admin = await loginDemo();
    await query('TRUNCATE email_audit RESTART IDENTITY');
    await admin.post('/api/users').send({
      email: 'carol@holical.dev',
      name: 'Carol',
      password: 'secret123',
    });
    const { rows } = await query<{ email: string }>('SELECT email FROM email_audit');
    expect(rows.some((r) => r.email === 'carol@holical.dev')).toBe(true);
    await query("DELETE FROM users WHERE email='carol@holical.dev'");
  });
});
