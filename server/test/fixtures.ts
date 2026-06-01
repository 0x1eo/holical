// Test-only data. Kept out of the production seed so deploys start clean.
import bcrypt from 'bcryptjs';
import { query } from '../src/db/pool.js';

export const HOLIDAYS_2026 = [
  { name: "New Year's Day", date: '2026-01-01' },
  { name: 'May Day', date: '2026-05-01' },
  { name: 'Christmas Day', date: '2026-12-25' },
  { name: 'Boxing Day', date: '2026-12-26' },
];

export const DEMO_USER = {
  email: 'demo@holical.dev',
  name: 'Demo Admin',
  password: 'password123',
  is_admin: true,
  auto_approve: true,
  allowance: 22,
  start_date: '2026-01-01',
};

export const EMPLOYEE_USER = {
  email: 'alice@holical.dev',
  name: 'Alice Employee',
  password: 'password123',
  is_admin: false,
  auto_approve: false,
  allowance: 22,
  start_date: '2026-01-01',
};

/** Insert the fixtures the test suite relies on (run after the production seed). */
export async function seedTestData(): Promise<void> {
  for (const h of HOLIDAYS_2026) {
    await query(
      `INSERT INTO public_holidays (name, date) VALUES ($1,$2)
       ON CONFLICT (date) DO UPDATE SET name=EXCLUDED.name`,
      [h.name, h.date],
    );
  }

  const hash = await bcrypt.hash(DEMO_USER.password, 10);
  const demo = await query<{ id: number }>(
    `INSERT INTO users (email, name, password_hash, is_admin, auto_approve, allowance, start_date)
     VALUES ($1,$2,$3,$4,$5,$6,$7)
     ON CONFLICT (email) DO UPDATE SET
       name=EXCLUDED.name, password_hash=EXCLUDED.password_hash,
       is_admin=EXCLUDED.is_admin, auto_approve=EXCLUDED.auto_approve,
       allowance=EXCLUDED.allowance
     RETURNING id`,
    [DEMO_USER.email, DEMO_USER.name, hash, DEMO_USER.is_admin,
     DEMO_USER.auto_approve, DEMO_USER.allowance, DEMO_USER.start_date],
  );
  const demoId = demo.rows[0].id;

  const dept = await query<{ id: number }>(
    `INSERT INTO departments (name, allowance, boss_id, sort_order)
     VALUES ('Engineering', 22, $1, 1)
     ON CONFLICT DO NOTHING RETURNING id`,
    [demoId],
  );
  let deptId = dept.rows[0]?.id;
  if (!deptId) {
    const existing = await query<{ id: number }>(
      `SELECT id FROM departments WHERE name='Engineering'`,
    );
    deptId = existing.rows[0]?.id;
  }

  const aliceHash = await bcrypt.hash(EMPLOYEE_USER.password, 10);
  await query(
    `INSERT INTO users (email, name, password_hash, is_admin, auto_approve, allowance, department_id, start_date)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
     ON CONFLICT (email) DO UPDATE SET
       name=EXCLUDED.name, password_hash=EXCLUDED.password_hash,
       auto_approve=EXCLUDED.auto_approve, department_id=EXCLUDED.department_id`,
    [EMPLOYEE_USER.email, EMPLOYEE_USER.name, aliceHash, EMPLOYEE_USER.is_admin,
     EMPLOYEE_USER.auto_approve, EMPLOYEE_USER.allowance, deptId,
     EMPLOYEE_USER.start_date],
  );
}
