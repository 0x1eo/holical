import { describe, it, expect, afterAll } from 'vitest';
import { pool, query } from '../src/db/pool.js';
import { buildAbsenceDigest } from '../src/email/digest.js';

afterAll(async () => {
  await query('UPDATE company SET daily_digest_enabled=FALSE, daily_digest_recipients=NULL WHERE id=1');
  await pool.end();
});

async function setDigest(enabled: boolean, recipients: string | null) {
  await query('UPDATE company SET daily_digest_enabled=$1, daily_digest_recipients=$2 WHERE id=1', [
    enabled,
    recipients,
  ]);
}

describe('daily absence digest', () => {
  it('returns null when disabled', async () => {
    await setDigest(false, 'ops@example.com');
    expect(await buildAbsenceDigest('2026-07-01')).toBeNull();
  });

  it('returns null when enabled but no recipients', async () => {
    await setDigest(true, '');
    expect(await buildAbsenceDigest('2026-07-01')).toBeNull();
  });

  it('lists who is away on the date when enabled', async () => {
    await setDigest(true, 'ops@example.com, hr@example.com');

    const u = await query<{ id: number }>(
      `INSERT INTO users (email, name, is_admin, auto_approve, allowance, start_date)
       VALUES ('digest@holical.dev','Digest User',false,false,22,'2026-01-01')
       ON CONFLICT (email) DO UPDATE SET name=EXCLUDED.name RETURNING id`,
    );
    const lt = await query<{ id: number }>(
      'SELECT id FROM leave_types WHERE deducts_allowance=TRUE ORDER BY id LIMIT 1',
    );
    await query(
      `INSERT INTO leaves (user_id, leave_type_id, date_start, date_end, day_part_start, day_part_end, working_days, status)
       VALUES ($1,$2,'2026-07-01','2026-07-01',1,1,1,'approved')`,
      [u.rows[0].id, lt.rows[0].id],
    );

    const d = await buildAbsenceDigest('2026-07-01');
    expect(d).not.toBeNull();
    expect(d!.to).toBe('ops@example.com, hr@example.com');
    expect(d!.body).toContain('Digest User');
  });
});
