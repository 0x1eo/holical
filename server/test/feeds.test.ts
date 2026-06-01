import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import { app, loginDemo, resetBookings, leaveTypeId } from './helpers.js';
import { pool, query } from '../src/db/pool.js';
import { EMPLOYEE_USER } from './fixtures.js';

afterAll(() => pool.end());

describe('iCal feeds', () => {
  beforeEach(resetBookings);

  it('creates a personal feed and serves it as iCal with events', async () => {
    const admin = await loginDemo();
    const annual = await leaveTypeId('Annual Leave');
    await admin.post('/api/leaves').send({ leaveTypeId: annual, start: '2026-04-06', end: '2026-04-08' });

    const created = await admin.post('/api/feeds').send({ type: 'calendar' });
    expect(created.status).toBe(201);
    expect(created.body.feed.url).toMatch(/\/feed\/.+\/ical\.ics/);
    const token = created.body.feed.token;

    const ics = await request(app).get(`/feed/${token}/ical.ics`);
    expect(ics.status).toBe(200);
    expect(ics.type).toMatch(/calendar/);
    expect(ics.text).toContain('BEGIN:VCALENDAR');
    expect(ics.text).toContain('BEGIN:VEVENT');
    expect(ics.text).toContain('20260406');

    const list = await admin.get('/api/feeds');
    expect(list.body.feeds.length).toBeGreaterThanOrEqual(1);
    await admin.delete(`/api/feeds/${created.body.feed.id}`);
  });

  it('404s an unknown feed token', async () => {
    const res = await request(app).get('/feed/nope/ical.ics');
    expect(res.status).toBe(404);
  });
});

describe('team view', () => {
  beforeEach(resetBookings);

  it('admin sees team members and their approved leaves', async () => {
    const alice = request.agent(app);
    await alice.post('/api/auth/login').send({ email: EMPLOYEE_USER.email, password: EMPLOYEE_USER.password });
    const birthday = await leaveTypeId('Birthday'); // auto-approve
    await alice.post('/api/leaves').send({ leaveTypeId: birthday, start: '2026-05-12', end: '2026-05-12' });

    const admin = await loginDemo();
    const res = await admin.get('/api/team?start=2026-05-01&end=2026-05-31');
    expect(res.status).toBe(200);
    expect(res.body.members.some((m: any) => m.name === 'Alice Employee')).toBe(true);
    expect(res.body.leaves.some((l: any) => l.user_name === 'Alice Employee')).toBe(true);
  });

  it('hides the team view from non-admins when company hides it', async () => {
    const admin = await loginDemo();
    await admin.put('/api/company').send({ is_team_view_hidden: true });

    const alice = request.agent(app);
    await alice.post('/api/auth/login').send({ email: EMPLOYEE_USER.email, password: EMPLOYEE_USER.password });
    const res = await alice.get('/api/team');
    expect(res.body.hidden).toBe(true);

    await admin.put('/api/company').send({ is_team_view_hidden: false });
  });
});

describe('password reset', () => {
  it('issues a token and updates the password', async () => {
    const admin = await loginDemo();
    // dedicated user so we don't disturb demo/alice credentials
    await admin.post('/api/users').send({
      email: 'reset@holical.dev',
      name: 'Reset User',
      password: 'origpass1',
    });

    const forgot = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'reset@holical.dev' });
    expect(forgot.status).toBe(200);

    const { rows } = await query<{ token: string }>(
      `SELECT pr.token FROM password_resets pr
         JOIN users u ON u.id = pr.user_id WHERE u.email='reset@holical.dev'`,
    );
    expect(rows[0]?.token).toBeTruthy();

    const reset = await request(app)
      .post('/api/auth/reset-password')
      .send({ token: rows[0].token, password: 'newpass99' });
    expect(reset.status).toBe(200);

    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'reset@holical.dev', password: 'newpass99' });
    expect(login.status).toBe(200);

    await query("DELETE FROM users WHERE email='reset@holical.dev'");
  });

  it('does not leak unknown emails', async () => {
    const res = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'nobody@holical.dev' });
    expect(res.status).toBe(200);
  });
});
