import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { app, loginDemo } from './helpers.js';
import { pool, query } from '../src/db/pool.js';
import { EMPLOYEE_USER } from './fixtures.js';

afterAll(() => pool.end());

const MGR = 'mgr@holical.dev';
const PLAIN = 'plain@holical.dev';

async function makeUser(email: string, name: string, deptId: number | null) {
  const hash = await bcrypt.hash('password123', 10);
  const { rows } = await query<{ id: number }>(
    `INSERT INTO users (email, name, password_hash, is_admin, auto_approve, allowance, department_id, start_date)
     VALUES ($1,$2,$3,false,false,22,$4,'2026-01-01')
     ON CONFLICT (email) DO UPDATE SET department_id=EXCLUDED.department_id RETURNING id`,
    [email, name, hash, deptId],
  );
  return rows[0].id;
}

async function login(email: string) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').send({ email, password: 'password123' });
  if (res.status !== 200) throw new Error(`login failed: ${res.status}`);
  return agent;
}

describe('team departments + manager overview', () => {
  beforeAll(async () => {
    const mgrId = await makeUser(MGR, 'Team Manager', null);
    const d = await query<{ id: number }>(
      `INSERT INTO departments (name, allowance, boss_id) VALUES ('Mgr Team', 22, $1) RETURNING id`,
      [mgrId],
    );
    const deptId = d.rows[0].id;
    await query('UPDATE users SET department_id=$1 WHERE id=$2', [deptId, mgrId]);
    // a plain member of the same team: not boss, not supervisor -> not a manager.
    await makeUser(PLAIN, 'Plain Member', deptId);
  });

  it('me reports is_manager for admins and managers, but not plain members', async () => {
    const demo = await loginDemo();
    expect((await demo.get('/api/me')).body.user.is_manager).toBe(true);

    const mgr = await login(MGR);
    expect((await mgr.get('/api/me')).body.user.is_manager).toBe(true);

    const plain = await login(PLAIN);
    expect((await plain.get('/api/me')).body.user.is_manager).toBe(false);
  });

  it('overview is forbidden for a non-manager', async () => {
    const plain = await login(PLAIN);
    const res = await plain.get('/api/team/overview');
    expect(res.status).toBe(403);
  });

  it('overview returns only the teams a manager runs', async () => {
    const mgr = await login(MGR);
    const res = await mgr.get('/api/team/overview');
    expect(res.status).toBe(200);
    const names = res.body.teams.map((t: any) => t.department.name);
    expect(names).toContain('Mgr Team');
    expect(names).not.toContain('Engineering');
  });

  it('overview returns every team for an admin', async () => {
    const demo = await loginDemo();
    const res = await demo.get('/api/team/overview');
    expect(res.status).toBe(200);
    const names = res.body.teams.map((t: any) => t.department.name);
    expect(names).toContain('Engineering');
    expect(names).toContain('Mgr Team');
  });

  it('team/departments is scoped to what the viewer can see', async () => {
    const alice = await login(EMPLOYEE_USER.email);
    const res = await alice.get('/api/team/departments');
    expect(res.status).toBe(200);
    const names = res.body.departments.map((d: any) => d.name);
    expect(names).toContain('Engineering');
  });
});
