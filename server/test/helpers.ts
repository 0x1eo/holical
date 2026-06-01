import request from 'supertest';
import type { Express } from 'express';
import { createApp } from '../src/app.js';
import { query } from '../src/db/pool.js';
import { DEMO_USER } from './fixtures.js';

export const app: Express = createApp();

export async function resetBookings() {
  // Keep users / leave_types / holidays / session; clear bookings for isolation.
  await query('TRUNCATE leaves RESTART IDENTITY');
}

export async function leaveTypeId(name: string): Promise<number> {
  const { rows } = await query<{ id: number }>(
    'SELECT id FROM leave_types WHERE name=$1',
    [name],
  );
  return rows[0].id;
}

/** Logs in the demo user and returns an agent with the session cookie. */
export async function loginDemo() {
  const agent = request.agent(app);
  const res = await agent
    .post('/api/auth/login')
    .send({ email: DEMO_USER.email, password: DEMO_USER.password });
  if (res.status !== 200) {
    throw new Error(`login failed: ${res.status} ${JSON.stringify(res.body)}`);
  }
  return agent;
}
