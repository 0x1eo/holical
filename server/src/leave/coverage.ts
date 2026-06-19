import dayjs from 'dayjs';
import { query } from '../db/pool.js';
import {
  LeaveValidationError,
  isWorkingDay,
  DATE_FMT,
  type WeekSchedule,
} from './engine.js';

const ACTIVE_STATUSES = ['new', 'approved', 'pended_revoke'];

export interface CoverageArgs {
  userId: number;
  departmentId: number;
  departmentName: string;
  start: string;
  end: string;
  week: WeekSchedule;
  holidays: Set<string>;
  minPresent: number;
}

// Rejects a booking that would drop the department below its minimum-present
// level on any working day in the range. Counts approved + pending leaves of
// activated teammates, plus the requester's new leave. A non-positive
// minPresent disables the check.
export async function assertTeamCoverage(args: CoverageArgs): Promise<void> {
  const { userId, departmentId, departmentName, start, end, week, holidays, minPresent } = args;
  if (minPresent <= 0) return;

  const sizeRes = await query<{ c: string }>(
    'SELECT COUNT(*) AS c FROM users WHERE department_id=$1 AND activated=TRUE',
    [departmentId],
  );
  const teamSize = Number(sizeRes.rows[0].c);

  const { rows } = await query<{ date_start: string; date_end: string }>(
    `SELECT l.date_start, l.date_end
       FROM leaves l JOIN users u ON u.id = l.user_id
      WHERE u.department_id = $1 AND u.activated = TRUE
        AND l.user_id <> $2
        AND l.status = ANY($3)
        AND l.date_start <= $5 AND l.date_end >= $4`,
    [departmentId, userId, ACTIVE_STATUSES, start, end],
  );

  let cur = dayjs(start);
  const last = dayjs(end);
  while (cur.isSameOrBefore(last, 'day')) {
    const iso = cur.format(DATE_FMT);
    if (isWorkingDay(iso, week) && !holidays.has(iso)) {
      let absent = 1; // the requester's own new leave
      for (const r of rows) {
        if (!cur.isBefore(dayjs(r.date_start), 'day') && !cur.isAfter(dayjs(r.date_end), 'day')) {
          absent += 1;
        }
      }
      if (teamSize - absent < minPresent) {
        const noun = minPresent === 1 ? 'person' : 'people';
        throw new LeaveValidationError(
          `${departmentName} needs at least ${minPresent} ${noun} present on ${iso}.`,
        );
      }
    }
    cur = cur.add(1, 'day');
  }
}
