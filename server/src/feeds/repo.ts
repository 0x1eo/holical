import { randomBytes } from 'node:crypto';
import { query } from '../db/pool.js';

export interface Feed {
  id: number;
  user_id: number;
  token: string;
  feed_type: string;
  name: string | null;
  department_id: number | null;
  created_at: string;
}

export async function listFeeds(userId: number): Promise<Feed[]> {
  const { rows } = await query<Feed>(
    'SELECT * FROM user_feeds WHERE user_id=$1 ORDER BY created_at',
    [userId],
  );
  return rows;
}

export async function createFeed(
  userId: number,
  feedType: 'calendar' | 'teamview',
  name?: string,
  departmentId?: number | null,
): Promise<Feed> {
  const token = randomBytes(18).toString('hex');
  // department scoping only applies to team feeds.
  const dept = feedType === 'teamview' ? departmentId ?? null : null;
  const { rows } = await query<Feed>(
    `INSERT INTO user_feeds (user_id, token, feed_type, name, department_id)
     VALUES ($1,$2,$3,$4,$5) RETURNING *`,
    [userId, token, feedType, name ?? null, dept],
  );
  return rows[0];
}

export async function deleteFeed(userId: number, id: number): Promise<boolean> {
  const { rowCount } = await query('DELETE FROM user_feeds WHERE id=$1 AND user_id=$2', [
    id,
    userId,
  ]);
  return (rowCount ?? 0) > 0;
}

export async function getFeedByToken(token: string): Promise<Feed | null> {
  const { rows } = await query<Feed>('SELECT * FROM user_feeds WHERE token=$1', [token]);
  return rows[0] ?? null;
}
