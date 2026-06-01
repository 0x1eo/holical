import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import { app, loginDemo, resetBookings, leaveTypeId } from './helpers.js';
import { pool, query } from '../src/db/pool.js';
import { EMPLOYEE_USER } from './fixtures.js';

afterAll(() => pool.end());

async function aliceId(admin: request.SuperAgentTest): Promise<number> {
  const users = (await admin.get('/api/users')).body.users;
  return users.find((u: any) => u.email === EMPLOYEE_USER.email).id;
}

describe('bank holidays admin', () => {
  beforeEach(resetBookings);

  it('creates, imports, and deletes holidays', async () => {
    const admin = await loginDemo();
    const created = await admin
      .post('/api/holidays')
      .send({ name: 'Test Day', date: '2026-03-17' });
    expect(created.status).toBe(201);

    // Import into a far-future year so we don't perturb other suites' ranges.
    const imported = await admin.post('/api/holidays/import?country=PT&year=2099');
    expect(imported.status).toBe(200);
    expect(imported.body.holidays.some((h: any) => h.name === 'Dia da Liberdade')).toBe(true);

    const del = await admin.delete(`/api/holidays/${created.body.holiday.id}`);
    expect(del.status).toBe(200);
    // Clean up imported future holidays.
    await query("DELETE FROM public_holidays WHERE date >= '2099-01-01'");
  });
});

describe('leave types admin', () => {
  beforeEach(resetBookings);

  it('creates a leave type and blocks deleting one in use', async () => {
    const admin = await loginDemo();
    const created = await admin.post('/api/leave-types').send({
      name: 'Conference',
      color: '#0ea5e9',
      deducts_allowance: false,
      auto_approve: true,
    });
    expect(created.status).toBe(201);
    const del = await admin.delete(`/api/leave-types/${created.body.leaveType.id}`);
    expect(del.status).toBe(200);

    // In-use type cannot be deleted.
    const annual = await leaveTypeId('Annual Leave');
    await admin.post('/api/leaves').send({ leaveTypeId: annual, start: '2026-02-02', end: '2026-02-03' });
    const blocked = await admin.delete(`/api/leave-types/${annual}`);
    expect(blocked.status).toBe(409);
  });
});

describe('work schedules affect day counting', () => {
  beforeEach(resetBookings);

  it('a 4-day week (Fri off) makes Fri a non-working day', async () => {
    const admin = await loginDemo();
    const alice = await aliceId(admin);

    // Give Alice a Mon–Thu schedule (Fri off).
    const sched = await admin
      .put(`/api/schedule/user/${alice}`)
      .send({ mon: 1, tue: 1, wed: 1, thu: 1, fri: 0, sat: 0, sun: 0 });
    expect(sched.status).toBe(200);

    const aliceAgent = request.agent(app);
    await aliceAgent
      .post('/api/auth/login')
      .send({ email: EMPLOYEE_USER.email, password: EMPLOYEE_USER.password });

    const annual = await leaveTypeId('Annual Leave');
    // Mon 2026-07-06 to Fri 2026-07-10, with Fri now off, so 4 working days.
    const booked = await aliceAgent
      .post('/api/leaves')
      .send({ leaveTypeId: annual, start: '2026-07-06', end: '2026-07-10' });
    expect(booked.status).toBe(201);
    expect(Number(booked.body.leave.working_days)).toBe(4);

    // Booking starting on Alice's day off (Fri) is rejected.
    const onOff = await aliceAgent
      .post('/api/leaves')
      .send({ leaveTypeId: annual, start: '2026-07-17', end: '2026-07-17' });
    expect(onOff.status).toBe(422);

    // Cleanup: revert Alice's schedule.
    await admin.delete(`/api/schedule/user/${alice}`);
  });
});

describe('allowance adjustment + carry-over', () => {
  beforeEach(resetBookings);

  it('manual adjustment changes the balance', async () => {
    const admin = await loginDemo();
    const alice = await aliceId(admin);
    const res = await admin
      .put(`/api/users/${alice}/allowance`)
      .send({ year: 2026, adjustment: 3 });
    expect(res.status).toBe(200);
    expect(res.body.balance.allowance).toBe(25); // 22 + 3
    expect(res.body.balance.remaining).toBe(25);
    // cleanup
    await admin.put(`/api/users/${alice}/allowance`).send({ year: 2026, adjustment: 0 });
  });

  it('carry-over caps remaining by company limit', async () => {
    const admin = await loginDemo();
    await admin.put('/api/company').send({ carry_over: 5 });
    const alice = await aliceId(admin);

    // Run carry-over from 2026 -> 2027. Alice used nothing -> remaining 22, capped to 5.
    const run = await admin.post('/api/allowance/carry-over?fromYear=2026');
    expect(run.status).toBe(200);
    expect(run.body.cap).toBe(5);

    const bal2027 = await admin.get(`/api/balance?year=2027`); // admin's own balance
    // Admin remaining 2026 also 22 -> carried 5 into 2027
    expect(bal2027.body.balance.carriedOver).toBe(5);
    expect(bal2027.body.balance.allowance).toBe(27);

    // cleanup
    await admin.put('/api/company').send({ carry_over: 0 });
    await query('TRUNCATE user_allowance_adjustments');
  });
});
