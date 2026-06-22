import dayjs from 'dayjs';
import { query } from '../db/pool.js';
import {
  computeBooking,
  LeaveValidationError,
  type LeaveTypeRow,
} from './engine.js';
import { findById, effectiveAllowance } from '../users/repo.js';
import { getAdjustment } from '../users/allowance.js';
import { getCompany } from '../company/repo.js';
import { canApprove, approversForUser, getDepartmentPolicy } from '../departments/repo.js';
import { getEffectiveSchedule } from '../schedule/repo.js';
import { assertTeamCoverage } from './coverage.js';

export const STATUS = {
  NEW: 'new',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  PENDED_REVOKE: 'pended_revoke',
  CANCELED: 'canceled',
} as const;

const ACTIVE_STATUSES = [STATUS.NEW, STATUS.APPROVED, STATUS.PENDED_REVOKE];

export interface LeaveRow {
  id: number;
  user_id: number;
  user_name?: string;
  leave_type_id: number;
  type_name: string;
  color: string;
  date_start: string;
  date_end: string;
  day_part_start: number;
  day_part_end: number;
  working_days: string; // pg returns numeric as string
  status: string;
  note: string | null;
  approver_id: number | null;
  decided_at: string | null;
  created_at: string;
  department_id?: number | null;
  department_name?: string | null;
}

export async function getLeaveTypes(): Promise<LeaveTypeRow[]> {
  const { rows } = await query<LeaveTypeRow>(
    'SELECT * FROM leave_types ORDER BY sort_order, id',
  );
  return rows;
}

export async function getHolidays(): Promise<{ id: number; name: string; date: string }[]> {
  const { rows } = await query<{ id: number; name: string; date: string }>(
    'SELECT id, name, date FROM public_holidays ORDER BY date',
  );
  return rows;
}

export async function getUserLeaves(userId: number): Promise<LeaveRow[]> {
  const { rows } = await query<LeaveRow>(
    `SELECT l.*, lt.name AS type_name, lt.color
       FROM leaves l JOIN leave_types lt ON lt.id = l.leave_type_id
      WHERE l.user_id = $1
      ORDER BY l.date_start DESC`,
    [userId],
  );
  return rows;
}

export async function getLeaveById(id: number): Promise<LeaveRow | null> {
  const { rows } = await query<LeaveRow>(
    `SELECT l.*, lt.name AS type_name, lt.color, u.name AS user_name
       FROM leaves l
       JOIN leave_types lt ON lt.id = l.leave_type_id
       JOIN users u ON u.id = l.user_id
      WHERE l.id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

export async function getUsedAllowance(
  userId: number,
  year: number,
): Promise<number> {
  const { rows } = await query<{ used: string | null }>(
    `SELECT COALESCE(SUM(l.working_days),0) AS used
       FROM leaves l JOIN leave_types lt ON lt.id = l.leave_type_id
      WHERE l.user_id = $1
        AND lt.deducts_allowance = TRUE
        AND l.status = ANY($2)
        AND EXTRACT(YEAR FROM l.date_start) = $3`,
    [userId, ACTIVE_STATUSES, year],
  );
  return Number(rows[0]?.used ?? 0);
}

// Accrued allowance: the department earns its allowance over the year rather
// than receiving it all on Jan 1. Prior years are fully accrued, future years
// not yet, the current year earns by elapsed month (rounded down to 0.5).
function accrueAllowance(base: number, year: number): number {
  const now = dayjs();
  if (year < now.year()) return base;
  if (year > now.year()) return 0;
  const monthsElapsed = now.month() + 1;
  return Math.floor(((base * monthsElapsed) / 12) * 2) / 2;
}

// Allowance lost (a negative number) when an employee is only on the books for
// part of the year — joining after Jan 1 or leaving before Dec 31. The nominal
// allowance is scaled by the fraction of the year they are employed, rounded to
// the nearest half day.
function prorateForEmployment(
  nominal: number,
  year: number,
  startDate: string,
  endDate: string | null,
): number {
  const yearStart = dayjs(`${year}-01-01`);
  const yearEnd = dayjs(`${year}-12-31`);
  const from = dayjs(startDate).isAfter(yearStart) ? dayjs(startDate) : yearStart;
  const to = endDate && dayjs(endDate).isBefore(yearEnd) ? dayjs(endDate) : yearEnd;
  if (to.isBefore(from, 'day')) return 0; // not employed at any point this year
  const employedDays = to.diff(from, 'day') + 1;
  const daysInYear = yearEnd.diff(yearStart, 'day') + 1;
  if (employedDays >= daysInYear) return nominal;
  return Math.round(((nominal * employedDays) / daysInYear) * 2) / 2;
}

export async function getBalance(userId: number, year: number) {
  const user = await findById(userId);
  if (!user) throw new Error('User not found');
  const nominal = await effectiveAllowance(user);

  const prorated = prorateForEmployment(nominal, year, user.start_date, user.end_date);
  const employment = prorated - nominal; // <= 0

  // Accrued departments earn their allowance over the year; this is separate
  // from the employment-date proration above and stacks on top of it.
  let base = prorated;
  if (user.department_id != null) {
    const dept = await getDepartmentPolicy(user.department_id);
    if (dept?.is_accrued_allowance) base = accrueAllowance(base, year);
  }
  const accrued = base - prorated; // <= 0

  const adj = await getAdjustment(userId, year);
  const allowance = base + adj.adjustment + adj.carried_over;
  const used = await getUsedAllowance(userId, year);
  return {
    year,
    nominal,
    base,
    employment,
    accrued,
    adjustment: adj.adjustment,
    carriedOver: adj.carried_over,
    allowance,
    used,
    remaining: allowance - used,
  };
}

export interface TypeUsage {
  name: string;
  color: string;
  used: number;
  cap: number | null; // annual ceiling derived from the type's limit, if any
}

export async function getUsageByType(userId: number, year: number): Promise<TypeUsage[]> {
  const { rows } = await query<{
    name: string;
    color: string;
    half_day: boolean;
    limit_period: 'month' | 'year' | null;
    limit_count: number | null;
    used: string;
  }>(
    `SELECT lt.name, lt.color, lt.half_day, lt.limit_period, lt.limit_count,
            COALESCE(SUM(l.working_days), 0) AS used
       FROM leave_types lt
       LEFT JOIN leaves l
         ON l.leave_type_id = lt.id
        AND l.user_id = $1
        AND l.status = ANY($2)
        AND EXTRACT(YEAR FROM l.date_start) = $3
      GROUP BY lt.id
      ORDER BY lt.sort_order, lt.id`,
    [userId, ACTIVE_STATUSES, year],
  );
  return rows
    .map((r) => {
      const used = Number(r.used);
      const weight = r.half_day ? 0.5 : 1;
      let cap: number | null = null;
      if (r.limit_count != null) {
        if (r.limit_period === 'year') cap = r.limit_count * weight;
        else if (r.limit_period === 'month') cap = 12 * r.limit_count * weight;
      }
      return { name: r.name, color: r.color, used, cap };
    })
    .filter((t) => t.used > 0);
}

export async function getDashboardStats(userId: number, year: number) {
  const [balance, byType, approverIds] = await Promise.all([
    getBalance(userId, year),
    getUsageByType(userId, year),
    approversForUser(userId),
  ]);
  let supervisors: string[] = [];
  if (approverIds.length) {
    const { rows } = await query<{ name: string }>(
      'SELECT name FROM users WHERE id = ANY($1) ORDER BY name',
      [approverIds],
    );
    supervisors = rows.map((r) => r.name);
  }
  const user = await findById(userId);
  let department: string | null = null;
  if (user?.department_id != null) {
    department = (await getDepartmentPolicy(user.department_id))?.name ?? null;
  }
  return { balance, byType, supervisors, department };
}

export interface BookArgs {
  userId: number;
  leaveTypeId: number;
  start: string;
  end: string;
  dayPartStart?: number;
  dayPartEnd?: number;
  note?: string;
}

export async function bookLeave(args: BookArgs): Promise<LeaveRow> {
  const company = await getCompany();
  if (company.is_readonly) {
    throw new LeaveValidationError(
      'The system is in read-only mode; new requests are disabled.',
    );
  }

  const user = await findById(args.userId);
  if (!user) throw new LeaveValidationError('User not found.');

  const types = await getLeaveTypes();
  const type = types.find((t) => t.id === args.leaveTypeId);
  if (!type) throw new LeaveValidationError('Unknown leave type.');

  const holidays = await getHolidays();
  const dept = user.department_id != null ? await getDepartmentPolicy(user.department_id) : null;
  // A department that does not observe public holidays works through them:
  // holidays count as working days and a booking may start on one.
  const observesHolidays = dept?.include_public_holidays ?? true;
  const effectiveHolidays = observesHolidays ? holidays : [];

  const allLeaves = await getUserLeaves(args.userId);
  const active = allLeaves.filter((l) => ACTIVE_STATUSES.includes(l.status as any));
  const sameType = active.filter((l) => l.leave_type_id === type.id);

  const year = dayjs(args.start).year();
  const balance = await getBalance(args.userId, year);
  const week = await getEffectiveSchedule(args.userId);

  const result = computeBooking({
    type,
    start: args.start,
    end: args.end,
    dayPartStart: args.dayPartStart,
    dayPartEnd: args.dayPartEnd,
    week,
    holidays: effectiveHolidays,
    existing: active.map((l) => ({
      date_start: l.date_start,
      date_end: l.date_end,
      day_part_start: l.day_part_start,
      day_part_end: l.day_part_end,
    })),
    sameTypeLeaves: sameType.map((l) => ({
      date_start: l.date_start,
      date_end: l.date_end,
    })),
    remainingAllowance: balance.remaining,
  });

  if (dept && dept.min_present > 0) {
    await assertTeamCoverage({
      userId: args.userId,
      departmentId: user.department_id!,
      departmentName: dept.name,
      start: result.start,
      end: result.end,
      week,
      holidays: new Set(effectiveHolidays.map((h) => h.date)),
      minPresent: dept.min_present,
    });
  }

  const autoApprove = user.auto_approve || type.auto_approve;
  const status = autoApprove ? STATUS.APPROVED : STATUS.NEW;

  const { rows } = await query<LeaveRow>(
    `INSERT INTO leaves
       (user_id, leave_type_id, date_start, date_end, day_part_start, day_part_end,
        working_days, status, note, decided_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9, CASE WHEN $8='approved' THEN now() ELSE NULL END)
     RETURNING *, (SELECT name FROM leave_types WHERE id=$2) AS type_name,
                  (SELECT color FROM leave_types WHERE id=$2) AS color`,
    [
      args.userId,
      type.id,
      result.start,
      result.end,
      result.dayPartStart,
      result.dayPartEnd,
      result.workingDays,
      status,
      args.note ?? null,
    ],
  );
  return rows[0];
}

export class LeaveActionError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function setStatus(
  leaveId: number,
  status: string,
  approverId: number | null,
): Promise<LeaveRow> {
  await query(
    `UPDATE leaves SET status=$1, approver_id=$2, decided_at=now() WHERE id=$3`,
    [status, approverId, leaveId],
  );
  return (await getLeaveById(leaveId))!;
}

export async function approveLeave(leaveId: number, approver: { id: number; is_admin: boolean }) {
  const leave = await getLeaveById(leaveId);
  if (!leave) throw new LeaveActionError(404, 'Leave not found.');
  const allowed = approver.is_admin || (await canApprove(approver.id, leave.user_id));
  if (!allowed) throw new LeaveActionError(403, 'You cannot approve this request.');

  if (leave.status === STATUS.NEW) {
    return setStatus(leaveId, STATUS.APPROVED, approver.id);
  }
  if (leave.status === STATUS.PENDED_REVOKE) {
    return setStatus(leaveId, STATUS.CANCELED, approver.id);
  }
  throw new LeaveActionError(409, 'This request is not awaiting a decision.');
}

export async function rejectLeave(leaveId: number, approver: { id: number; is_admin: boolean }) {
  const leave = await getLeaveById(leaveId);
  if (!leave) throw new LeaveActionError(404, 'Leave not found.');
  const allowed = approver.is_admin || (await canApprove(approver.id, leave.user_id));
  if (!allowed) throw new LeaveActionError(403, 'You cannot reject this request.');

  if (leave.status === STATUS.NEW) {
    return setStatus(leaveId, STATUS.REJECTED, approver.id);
  }
  if (leave.status === STATUS.PENDED_REVOKE) {
    return setStatus(leaveId, STATUS.APPROVED, approver.id);
  }
  throw new LeaveActionError(409, 'This request is not awaiting a decision.');
}

export async function cancelLeave(leaveId: number, userId: number) {
  const leave = await getLeaveById(leaveId);
  if (!leave) throw new LeaveActionError(404, 'Leave not found.');
  if (leave.user_id !== userId) throw new LeaveActionError(403, 'Not your request.');
  if (![STATUS.NEW, STATUS.APPROVED].includes(leave.status as any)) {
    throw new LeaveActionError(409, 'This request cannot be cancelled.');
  }
  return setStatus(leaveId, STATUS.CANCELED, null);
}

export async function revokeLeave(leaveId: number, userId: number) {
  const leave = await getLeaveById(leaveId);
  if (!leave) throw new LeaveActionError(404, 'Leave not found.');
  if (leave.user_id !== userId) throw new LeaveActionError(403, 'Not your request.');
  if (leave.status !== STATUS.APPROVED) {
    throw new LeaveActionError(409, 'Only approved leave can be revoked.');
  }
  const user = await findById(userId);
  const type = (await getLeaveTypes()).find((t) => t.id === leave.leave_type_id);
  const autoApprove = (user?.auto_approve ?? false) || (type?.auto_approve ?? false);
  return setStatus(leaveId, autoApprove ? STATUS.CANCELED : STATUS.PENDED_REVOKE, null);
}

export async function deleteLeave(userId: number, leaveId: number): Promise<boolean> {
  const { rowCount } = await query('DELETE FROM leaves WHERE id=$1 AND user_id=$2', [
    leaveId,
    userId,
  ]);
  return (rowCount ?? 0) > 0;
}

export async function getRequests(user: { id: number; is_admin: boolean }) {
  const mine = await getUserLeaves(user.id);

  let toApprove: LeaveRow[] = [];
  const { rows } = await query<LeaveRow>(
    `SELECT l.*, lt.name AS type_name, lt.color, u.name AS user_name,
            u.department_id, d.name AS department_name
       FROM leaves l
       JOIN leave_types lt ON lt.id = l.leave_type_id
       JOIN users u ON u.id = l.user_id
       LEFT JOIN departments d ON d.id = u.department_id
      WHERE l.status = ANY($1) AND l.user_id <> $2
      ORDER BY l.created_at DESC`,
    [[STATUS.NEW, STATUS.PENDED_REVOKE], user.id],
  );
  if (user.is_admin) {
    toApprove = rows;
  } else {
    const filtered: LeaveRow[] = [];
    for (const r of rows) {
      const approvers = await approversForUser(r.user_id);
      if (approvers.includes(user.id)) filtered.push(r);
    }
    toApprove = filtered;
  }
  return { mine, toApprove };
}

export async function addComment(leaveId: number, userId: number, comment: string) {
  await query(
    `INSERT INTO comments (entity_type, entity_id, user_id, comment)
     VALUES ('LEAVE', $1, $2, $3)`,
    [leaveId, userId, comment],
  );
}

export async function getComments(leaveId: number) {
  const { rows } = await query(
    `SELECT c.id, c.comment, c.created_at, u.name AS user_name
       FROM comments c LEFT JOIN users u ON u.id = c.user_id
      WHERE c.entity_type='LEAVE' AND c.entity_id=$1
      ORDER BY c.created_at`,
    [leaveId],
  );
  return rows;
}
