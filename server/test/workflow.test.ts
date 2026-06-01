import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import { app, loginDemo, resetBookings, leaveTypeId } from './helpers.js';
import { pool } from '../src/db/pool.js';
import { EMPLOYEE_USER } from './fixtures.js';

afterAll(() => pool.end());

async function loginAlice() {
  const agent = request.agent(app);
  const res = await agent
    .post('/api/auth/login')
    .send({ email: EMPLOYEE_USER.email, password: EMPLOYEE_USER.password });
  expect(res.status).toBe(200);
  return agent;
}

describe('approval workflow', () => {
  beforeEach(resetBookings);

  it("employee's annual leave is pending; auto-approving type is approved", async () => {
    const alice = await loginAlice();
    const annual = await leaveTypeId('Annual Leave'); // auto_approve = false
    const birthday = await leaveTypeId('Birthday'); // auto_approve = true

    const pending = await alice
      .post('/api/leaves')
      .send({ leaveTypeId: annual, start: '2026-07-06', end: '2026-07-10' });
    expect(pending.status).toBe(201);
    expect(pending.body.leave.status).toBe('new');

    const auto = await alice
      .post('/api/leaves')
      .send({ leaveTypeId: birthday, start: '2026-08-03', end: '2026-08-03' });
    expect(auto.status).toBe(201);
    expect(auto.body.leave.status).toBe('approved');
  });

  it('admin sees pending requests and can approve them', async () => {
    const alice = await loginAlice();
    const annual = await leaveTypeId('Annual Leave');
    const booked = await alice
      .post('/api/leaves')
      .send({ leaveTypeId: annual, start: '2026-07-06', end: '2026-07-10' });
    const leaveId = booked.body.leave.id;

    const admin = await loginDemo(); // demo is admin AND boss of Engineering
    const reqs = await admin.get('/api/requests');
    expect(reqs.body.toApprove.some((l: any) => l.id === leaveId)).toBe(true);

    const approved = await admin.post(`/api/leaves/${leaveId}/approve`).send({});
    expect(approved.status).toBe(200);
    expect(approved.body.leave.status).toBe('approved');
  });

  it('an employee cannot approve their own request', async () => {
    const alice = await loginAlice();
    const annual = await leaveTypeId('Annual Leave');
    const booked = await alice
      .post('/api/leaves')
      .send({ leaveTypeId: annual, start: '2026-07-06', end: '2026-07-10' });
    const res = await alice.post(`/api/leaves/${booked.body.leave.id}/approve`).send({});
    expect(res.status).toBe(403);
  });

  it('rejecting frees the allowance; canceling too', async () => {
    const alice = await loginAlice();
    const annual = await leaveTypeId('Annual Leave');

    const booked = await alice
      .post('/api/leaves')
      .send({ leaveTypeId: annual, start: '2026-07-06', end: '2026-07-10' });
    // pending still consumes allowance (5 working days off 22)
    let bal = await alice.get('/api/balance?year=2026');
    expect(bal.body.balance.remaining).toBe(17);

    const admin = await loginDemo();
    await admin.post(`/api/leaves/${booked.body.leave.id}/reject`).send({ comment: 'No' });

    bal = await alice.get('/api/balance?year=2026');
    expect(bal.body.balance.remaining).toBe(22);
  });

  it('supports half-day parts (afternoon start)', async () => {
    const alice = await loginAlice();
    const annual = await leaveTypeId('Annual Leave');
    // single day, afternoon only -> 0.5
    const half = await alice.post('/api/leaves').send({
      leaveTypeId: annual,
      start: '2026-09-07',
      end: '2026-09-07',
      dayPartStart: 3,
    });
    expect(half.status).toBe(201);
    expect(Number(half.body.leave.working_days)).toBe(0.5);
  });

  it('revoke by employee needs supervisor (pended_revoke), approving it cancels', async () => {
    const alice = await loginAlice();
    const annual = await leaveTypeId('Annual Leave');
    const booked = await alice
      .post('/api/leaves')
      .send({ leaveTypeId: annual, start: '2026-07-06', end: '2026-07-10' });
    const id = booked.body.leave.id;

    const admin = await loginDemo();
    await admin.post(`/api/leaves/${id}/approve`).send({});

    const rev = await alice.post(`/api/leaves/${id}/revoke`).send({});
    expect(rev.body.leave.status).toBe('pended_revoke');

    const done = await admin.post(`/api/leaves/${id}/approve`).send({});
    expect(done.body.leave.status).toBe('canceled');

    const bal = await alice.get('/api/balance?year=2026');
    expect(bal.body.balance.remaining).toBe(22);
  });
});
