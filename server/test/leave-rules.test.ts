import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import { loginDemo, resetBookings, leaveTypeId } from './helpers.js';
import { pool } from '../src/db/pool.js';

afterAll(() => pool.end());

describe('leave booking rules', () => {
  beforeEach(resetBookings);

  it('14-day request costs exactly 10 working days; balance 22 → 12', async () => {
    const agent = await loginDemo();
    const annual = await leaveTypeId('Annual Leave');

    const before = await agent.get('/api/balance?year=2026');
    expect(before.body.balance.remaining).toBe(22);

    // 2026-01-05 (Mon) → 2026-01-18 (Sun) = 14 calendar days, 10 working days.
    const res = await agent.post('/api/leaves').send({
      leaveTypeId: annual,
      start: '2026-01-05',
      end: '2026-01-18',
    });
    expect(res.status).toBe(201);
    expect(Number(res.body.leave.working_days)).toBe(10);
    expect(res.body.balance.remaining).toBe(12);

    const after = await agent.get('/api/balance?year=2026');
    expect(after.body.balance.remaining).toBe(12);
  });

  it('rejects a booking that starts on a weekend', async () => {
    const agent = await loginDemo();
    const annual = await leaveTypeId('Annual Leave');
    // 2026-01-10 is a Saturday.
    const res = await agent
      .post('/api/leaves')
      .send({ leaveTypeId: annual, start: '2026-01-10', end: '2026-01-12' });
    expect(res.status).toBe(422);
    expect(res.body.error).toMatch(/weekend/i);
  });

  it('rejects a weekday public holiday and names it (May Day)', async () => {
    const agent = await loginDemo();
    const annual = await leaveTypeId('Annual Leave');
    // 2026-05-01 is a Friday and a public holiday.
    const res = await agent
      .post('/api/leaves')
      .send({ leaveTypeId: annual, start: '2026-05-01', end: '2026-05-01' });
    expect(res.status).toBe(422);
    expect(res.body.error).toMatch(/May Day/);
  });

  it('rejects an overlapping booking', async () => {
    const agent = await loginDemo();
    const annual = await leaveTypeId('Annual Leave');
    const first = await agent
      .post('/api/leaves')
      .send({ leaveTypeId: annual, start: '2026-02-02', end: '2026-02-06' });
    expect(first.status).toBe(201);
    const overlap = await agent
      .post('/api/leaves')
      .send({ leaveTypeId: annual, start: '2026-02-05', end: '2026-02-09' });
    expect(overlap.status).toBe(422);
    expect(overlap.body.error).toMatch(/overlap/i);
  });

  it('allows a morning annual leave and an afternoon free half-day on the same day', async () => {
    const agent = await loginDemo();
    const annual = await leaveTypeId('Annual Leave');
    const free = await leaveTypeId('Free half-day');

    // 2026-02-02 is a Monday. Morning = annual leave, afternoon = free half-day.
    const morning = await agent
      .post('/api/leaves')
      .send({ leaveTypeId: annual, start: '2026-02-02', end: '2026-02-02', dayPartStart: 2 });
    expect(morning.status).toBe(201);
    expect(Number(morning.body.leave.working_days)).toBe(0.5);

    const afternoon = await agent
      .post('/api/leaves')
      .send({ leaveTypeId: free, start: '2026-02-02', end: '2026-02-02', dayPartStart: 3 });
    expect(afternoon.status).toBe(201);
    expect(Number(afternoon.body.leave.working_days)).toBe(0.5);
  });

  it('rejects two bookings that occupy the same half of a day', async () => {
    const agent = await loginDemo();
    const annual = await leaveTypeId('Annual Leave');
    const free = await leaveTypeId('Free half-day');

    const first = await agent
      .post('/api/leaves')
      .send({ leaveTypeId: annual, start: '2026-02-02', end: '2026-02-02', dayPartStart: 2 });
    expect(first.status).toBe(201);

    // Free half-day defaults to the morning — collides with the morning annual leave.
    const second = await agent
      .post('/api/leaves')
      .send({ leaveTypeId: free, start: '2026-02-02', end: '2026-02-02', dayPartStart: 2 });
    expect(second.status).toBe(422);
    expect(second.body.error).toMatch(/overlap/i);
  });

  it('free half-day costs ½ day; a second in the same month is rejected', async () => {
    const agent = await loginDemo();
    const free = await leaveTypeId('Free half-day');

    const first = await agent
      .post('/api/leaves')
      .send({ leaveTypeId: free, start: '2026-03-04', end: '2026-03-04' });
    expect(first.status).toBe(201);
    expect(Number(first.body.leave.working_days)).toBe(0.5);

    const second = await agent
      .post('/api/leaves')
      .send({ leaveTypeId: free, start: '2026-03-18', end: '2026-03-18' });
    expect(second.status).toBe(422);
    expect(second.body.error).toMatch(/month/i);

    // A different month is allowed.
    const april = await agent
      .post('/api/leaves')
      .send({ leaveTypeId: free, start: '2026-04-01', end: '2026-04-01' });
    expect(april.status).toBe(201);
  });

  it('does not deduct free half-days from the annual allowance', async () => {
    const agent = await loginDemo();
    const free = await leaveTypeId('Free half-day');
    await agent
      .post('/api/leaves')
      .send({ leaveTypeId: free, start: '2026-03-04', end: '2026-03-04' });
    const bal = await agent.get('/api/balance?year=2026');
    expect(bal.body.balance.remaining).toBe(22);
  });

  it('birthday costs 1 day; a second within the year is rejected', async () => {
    const agent = await loginDemo();
    const bday = await leaveTypeId('Birthday');

    const first = await agent
      .post('/api/leaves')
      .send({ leaveTypeId: bday, start: '2026-06-15', end: '2026-06-15' });
    expect(first.status).toBe(201);
    expect(Number(first.body.leave.working_days)).toBe(1);

    const second = await agent
      .post('/api/leaves')
      .send({ leaveTypeId: bday, start: '2026-09-21', end: '2026-09-21' });
    expect(second.status).toBe(422);
    expect(second.body.error).toMatch(/year/i);
  });
});
