import { query } from '../db/pool.js';
import type { WeekSchedule } from '../leave/engine.js';

export interface ScheduleRow {
  id: number;
  user_id: number | null;
  mon: number;
  tue: number;
  wed: number;
  thu: number;
  fri: number;
  sat: number;
  sun: number;
}

const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
export type DayKey = (typeof DAYS)[number];

/** Convert a DB row to a JS-weekday-indexed array (0=Sun .. 6=Sat). */
export function scheduleToWeek(row: ScheduleRow): WeekSchedule {
  return [row.sun, row.mon, row.tue, row.wed, row.thu, row.fri, row.sat];
}

export async function getCompanySchedule(): Promise<ScheduleRow | null> {
  const { rows } = await query<ScheduleRow>(
    'SELECT * FROM schedules WHERE user_id IS NULL',
  );
  return rows[0] ?? null;
}

export async function getUserSchedule(userId: number): Promise<ScheduleRow | null> {
  const { rows } = await query<ScheduleRow>(
    'SELECT * FROM schedules WHERE user_id = $1',
    [userId],
  );
  return rows[0] ?? null;
}

/** The schedule that applies to a user: their own, else the company default. */
export async function getEffectiveSchedule(userId: number): Promise<WeekSchedule> {
  const own = await getUserSchedule(userId);
  if (own) return scheduleToWeek(own);
  const company = await getCompanySchedule();
  if (company) return scheduleToWeek(company);
  return [0, 1, 1, 1, 1, 1, 0];
}

function pickDays(input: Partial<Record<DayKey, number>>): number[] {
  return DAYS.map((d) => {
    const v = input[d];
    return v === 0 || v === 1 || v === 2 || v === 3 ? v : 1;
  });
}

export async function updateCompanySchedule(
  input: Partial<Record<DayKey, number>>,
): Promise<ScheduleRow> {
  const v = pickDays(input);
  const { rows } = await query<ScheduleRow>(
    `INSERT INTO schedules (user_id, mon, tue, wed, thu, fri, sat, sun)
     VALUES (NULL,$1,$2,$3,$4,$5,$6,$7)
     ON CONFLICT ((user_id IS NULL)) WHERE user_id IS NULL
     DO UPDATE SET mon=$1,tue=$2,wed=$3,thu=$4,fri=$5,sat=$6,sun=$7
     RETURNING *`,
    v,
  );
  return rows[0];
}

export async function upsertUserSchedule(
  userId: number,
  input: Partial<Record<DayKey, number>>,
): Promise<ScheduleRow> {
  const v = pickDays(input);
  const { rows } = await query<ScheduleRow>(
    `INSERT INTO schedules (user_id, mon, tue, wed, thu, fri, sat, sun)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
     ON CONFLICT (user_id)
     DO UPDATE SET mon=$2,tue=$3,wed=$4,thu=$5,fri=$6,sat=$7,sun=$8
     RETURNING *`,
    [userId, ...v],
  );
  return rows[0];
}

export async function deleteUserSchedule(userId: number): Promise<void> {
  await query('DELETE FROM schedules WHERE user_id = $1', [userId]);
}
