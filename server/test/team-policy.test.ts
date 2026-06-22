import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { app, leaveTypeId } from './helpers.js';
import { pool, query } from '../src/db/pool.js';
import { getBalance } from '../src/leave/service.js';

afterAll(() => pool.end());

async function makeDept(
  name: string,
  opts: { min_present?: number; include_public_holidays?: boolean; is_accrued_allowance?: boolean } = {},
): Promise<number> {
  const { rows } = await query<{ id: number }>(
    `INSERT INTO departments (name, allowance, include_public_holidays, is_accrued_allowance, min_present)
     VALUES ($1, 22, $2, $3, $4) RETURNING id`,
    [
      name,
      opts.include_public_holidays ?? true,
      opts.is_accrued_allowance ?? false,
      opts.min_present ?? 0,
    ],
  );
  return rows[0].id;
}

async function makeUser(
  email: string,
  deptId: number | null,
  allowance = 22,
  startDate = '2026-01-01',
): Promise<number> {
  const hash = await bcrypt.hash('password123', 10);
  const { rows } = await query<{ id: number }>(
    `INSERT INTO users (email, name, password_hash, is_admin, auto_approve, allowance, department_id, start_date)
     VALUES ($1,$1,$2,false,false,$3,$4,$5) RETURNING id`,
    [email, hash, allowance, deptId, startDate],
  );
  return rows[0].id;
}

async function login(email: string) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').send({ email, password: 'password123' });
  if (res.status !== 200) throw new Error(`login failed: ${res.status}`);
  return agent;
}

describe('per-team coverage rule', () => {
  let annual: number;

  beforeAll(async () => {
    annual = await leaveTypeId('Annual Leave');
  });

  it('blocks a booking that would drop the team below its minimum present', async () => {
    const deptId = await makeDept('Coverage Team', { min_present: 1 });
    await makeUser('cov-a@holical.dev', deptId);
    await makeUser('cov-b@holical.dev', deptId);

    const a = await login('cov-a@holical.dev');
    const first = await a
      .post('/api/leaves')
      .send({ leaveTypeId: annual, start: '2026-02-02', end: '2026-02-02' });
    // team of 2, one away -> one present, still meets minimum of 1.
    expect(first.status).toBe(201);

    const b = await login('cov-b@holical.dev');
    const second = await b
      .post('/api/leaves')
      .send({ leaveTypeId: annual, start: '2026-02-02', end: '2026-02-02' });
    // both away -> zero present, below minimum of 1.
    expect(second.status).toBe(422);
    expect(second.body.error).toMatch(/present/i);
  });
});

describe('per-team holiday observance', () => {
  it('lets a non-observing department book through a public holiday', async () => {
    const annual = await leaveTypeId('Annual Leave');
    const deptId = await makeDept('No Holidays Team', { include_public_holidays: false });
    await makeUser('nohol@holical.dev', deptId);

    const agent = await login('nohol@holical.dev');
    // 2026-05-01 is a Friday public holiday (May Day) in the fixtures.
    const res = await agent
      .post('/api/leaves')
      .send({ leaveTypeId: annual, start: '2026-05-01', end: '2026-05-01' });
    expect(res.status).toBe(201);
    expect(Number(res.body.leave.working_days)).toBe(1);
  });
});

describe('per-team accrued allowance', () => {
  it('accrues nothing for a future year and the full amount for a past year', async () => {
    const deptId = await makeDept('Accrual Team', { is_accrued_allowance: true });
    // Employed across all the tested years so this isolates accrual from the
    // separate part-year employment proration.
    const uid = await makeUser('accrue@holical.dev', deptId, 24, '1990-01-01');

    const future = await getBalance(uid, 3000);
    expect(future.base).toBe(0);

    const past = await getBalance(uid, 2000);
    expect(past.base).toBe(24);
  });
});

describe('part-year employment proration', () => {
  it('prorates the allowance for an employee who joins mid-year', async () => {
    const deptId = await makeDept('Mid-year Team');
    // Joins 2026-07-01: employed 184 of 365 days → 24 × 184/365 ≈ 12.1 → 12.
    const uid = await makeUser('midyear@holical.dev', deptId, 24, '2026-07-01');

    const bal = await getBalance(uid, 2026);
    expect(bal.nominal).toBe(24);
    expect(bal.employment).toBe(-12);
    expect(bal.allowance).toBe(12);
    expect(bal.remaining).toBe(12);
  });

  it('gives a full-year employee their whole nominal allowance', async () => {
    const deptId = await makeDept('Full-year Team');
    const uid = await makeUser('fullyear@holical.dev', deptId, 24, '2026-01-01');

    const bal = await getBalance(uid, 2026);
    expect(bal.employment).toBe(0);
    expect(bal.allowance).toBe(24);
  });
});
