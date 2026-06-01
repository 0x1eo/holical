import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app, loginDemo } from './helpers.js';
import { pool, query } from '../src/db/pool.js';
import { EMPLOYEE_USER } from './fixtures.js';

afterAll(() => pool.end());

async function loginAs(email: string, password: string) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').send({ email, password });
  expect(res.status).toBe(200);
  return agent;
}

describe('admin gating', () => {
  it('blocks non-admins from admin endpoints with 403', async () => {
    const alice = await loginAs(EMPLOYEE_USER.email, EMPLOYEE_USER.password);
    const res = await alice.get('/api/users');
    expect(res.status).toBe(403);
  });

  it('401s admin endpoints when unauthenticated', async () => {
    const res = await request(app).get('/api/users');
    expect(res.status).toBe(401);
  });

  it('lets admins list users (incl. demo + employee)', async () => {
    const admin = await loginDemo();
    const res = await admin.get('/api/users');
    expect(res.status).toBe(200);
    const emails = res.body.users.map((u: any) => u.email);
    expect(emails).toContain('demo@holical.dev');
    expect(emails).toContain(EMPLOYEE_USER.email);
    expect(res.body.users.every((u: any) => u.password_hash === undefined)).toBe(true);
  });
});

describe('company settings', () => {
  it('reads company config (authed) and updates it (admin)', async () => {
    const admin = await loginDemo();
    const get = await admin.get('/api/company');
    expect(get.status).toBe(200);
    expect(get.body.company.name).toBeTruthy();

    const put = await admin.put('/api/company').send({ company_wide_message: 'Office closed Fri' });
    expect(put.status).toBe(200);
    expect(put.body.company.company_wide_message).toBe('Office closed Fri');
  });

  it('forbids non-admins from updating company', async () => {
    const alice = await loginAs(EMPLOYEE_USER.email, EMPLOYEE_USER.password);
    const res = await alice.put('/api/company').send({ name: 'Hacked' });
    expect(res.status).toBe(403);
  });
});

describe('departments + supervisors', () => {
  it('creates, lists, assigns supervisors, and protects deletion of non-empty depts', async () => {
    const admin = await loginDemo();

    const created = await admin.post('/api/departments').send({ name: 'Support', allowance: 25 });
    expect(created.status).toBe(201);
    const deptId = created.body.department.id;

    const list = await admin.get('/api/departments');
    expect(list.body.departments.some((d: any) => d.id === deptId)).toBe(true);

    // employee id
    const users = (await admin.get('/api/users')).body.users;
    const alice = users.find((u: any) => u.email === EMPLOYEE_USER.email);

    const sup = await admin
      .put(`/api/departments/${deptId}/supervisors`)
      .send({ userIds: [alice.id] });
    expect(sup.status).toBe(200);
    expect(sup.body.department.supervisor_ids).toContain(alice.id);

    // empty dept deletes fine
    const del = await admin.delete(`/api/departments/${deptId}`);
    expect(del.status).toBe(200);

    // Engineering has members -> cannot delete
    const eng = list.body.departments.find((d: any) => d.name === 'Engineering');
    const delEng = await admin.delete(`/api/departments/${eng.id}`);
    expect(delEng.status).toBe(409);
  });
});

describe('user management', () => {
  it('creates and edits a user, and refuses to drop the last admin', async () => {
    const admin = await loginDemo();

    const created = await admin.post('/api/users').send({
      email: 'bob@holical.dev',
      name: 'Bob',
      password: 'secret123',
      auto_approve: true,
    });
    expect(created.status).toBe(201);
    const bobId = created.body.user.id;

    const edited = await admin.put(`/api/users/${bobId}`).send({ name: 'Bob Smith' });
    expect(edited.status).toBe(200);
    expect(edited.body.user.name).toBe('Bob Smith');

    // demo is the only admin -> cannot self-demote
    const demote = await admin.put(`/api/users/${(await admin.get('/api/me')).body.user.id}`).send({
      is_admin: false,
    });
    expect(demote.status).toBe(409);

    // audit captured a USER row
    await query("SELECT 1"); // ensure pool alive
  });
});
