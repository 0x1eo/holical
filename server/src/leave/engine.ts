import dayjs, { type Dayjs } from 'dayjs';
import isSameOrBefore from 'dayjs/plugin/isSameOrBefore.js';
import customParseFormat from 'dayjs/plugin/customParseFormat.js';

dayjs.extend(isSameOrBefore);
dayjs.extend(customParseFormat);

export const DATE_FMT = 'YYYY-MM-DD';

export interface LeaveTypeRow {
  id: number;
  name: string;
  color: string;
  deducts_allowance: boolean;
  auto_approve: boolean;
  half_day: boolean;
  single_day: boolean;
  limit_period: 'month' | 'year' | null;
  limit_count: number | null;
  sort_order: number;
}

export interface ExistingLeave {
  date_start: string;
  date_end: string;
}

// A week schedule indexed by JS weekday (0=Sun .. 6=Sat). Each value is a
// day-part code: 1 whole working day, 2 morning only, 3 afternoon only, 0 off.
export type WeekSchedule = number[];

// Default: Mon–Fri whole days, weekend off.
export const DEFAULT_WEEK: WeekSchedule = [0, 1, 1, 1, 1, 1, 0];

/** Fraction of a working day a schedule code represents. */
export function scheduleFraction(code: number): number {
  if (code === DAY_WHOLE) return 1;
  if (code === DAY_MORNING || code === DAY_AFTERNOON) return 0.5;
  return 0;
}

/** True if the date falls on a Sat/Sun. Only used to word error messages. */
export function isWeekend(date: string): boolean {
  const d = dayjs(date).day();
  return d === 0 || d === 6;
}

/** Whether a date is a working day under the given schedule (ignoring holidays). */
export function isWorkingDay(date: string, week: WeekSchedule = DEFAULT_WEEK): boolean {
  return scheduleFraction(week[dayjs(date).day()]) > 0;
}

/**
 * Count working days in the inclusive range [start, end] under a schedule,
 * excluding public holidays. Schedule half-days contribute 0.5.
 */
export function countWorkingDays(
  start: string,
  end: string,
  holidays: Set<string>,
  week: WeekSchedule = DEFAULT_WEEK,
): number {
  let count = 0;
  let cur: Dayjs = dayjs(start);
  const last = dayjs(end);
  while (cur.isSameOrBefore(last, 'day')) {
    const iso = cur.format(DATE_FMT);
    if (!holidays.has(iso)) count += scheduleFraction(week[cur.day()]);
    cur = cur.add(1, 'day');
  }
  return count;
}

/** Two inclusive date ranges overlap. */
export function rangesOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string,
): boolean {
  return !(dayjs(aEnd).isBefore(bStart) || dayjs(bEnd).isBefore(aStart));
}

export class LeaveValidationError extends Error {
  status = 422;
  constructor(message: string) {
    super(message);
    this.name = 'LeaveValidationError';
  }
}

// Day-part codes match the legacy app: 1 = whole day, 2 = morning only,
// 3 = afternoon only.
export const DAY_WHOLE = 1;
export const DAY_MORNING = 2;
export const DAY_AFTERNOON = 3;

export interface ComputeArgs {
  type: LeaveTypeRow;
  start: string;
  end: string;
  dayPartStart?: number;
  dayPartEnd?: number;
  week?: WeekSchedule;
  holidays: { name: string; date: string }[];
  existing: ExistingLeave[];
  // Leaves of the same type for limit-period checks.
  sameTypeLeaves: ExistingLeave[];
  // Remaining allowance for the relevant year (only used for deducting types).
  remainingAllowance: number;
}

export interface ComputeResult {
  workingDays: number;
  start: string;
  end: string;
  dayPartStart: number;
  dayPartEnd: number;
}

/**
 * Validate a prospective booking and compute its working-day cost.
 * Throws LeaveValidationError (422) on any rule violation.
 */
export function computeBooking(args: ComputeArgs): ComputeResult {
  const { type } = args;
  let { start, end } = args;
  let dayPartStart = args.dayPartStart ?? DAY_WHOLE;
  let dayPartEnd = args.dayPartEnd ?? DAY_WHOLE;
  const week = args.week ?? DEFAULT_WEEK;

  if (!dayjs(start, DATE_FMT, true).isValid()) {
    throw new LeaveValidationError('Invalid start date.');
  }
  if (!dayjs(end, DATE_FMT, true).isValid()) {
    throw new LeaveValidationError('Invalid end date.');
  }
  if (dayjs(end).isBefore(start)) {
    throw new LeaveValidationError('End date cannot be before start date.');
  }

  // Single-day / half-day types must be exactly one day.
  if ((type.single_day || type.half_day) && start !== end) {
    end = start;
  }
  // A half-day type is always a single morning/afternoon.
  if (type.half_day) {
    if (dayPartStart === DAY_WHOLE) dayPartStart = DAY_MORNING;
    dayPartEnd = dayPartStart;
  }

  const holidaySet = new Set(args.holidays.map((h) => h.date));
  const holidayByDate = new Map(args.holidays.map((h) => [h.date, h.name]));

  // Rule: a booking may not START on a non-working day. Keep the familiar
  // "weekend" wording when the day genuinely is Sat/Sun.
  if (!isWorkingDay(start, week)) {
    throw new LeaveValidationError(
      isWeekend(start)
        ? 'Leave cannot start on a weekend.'
        : 'Leave cannot start on a non-working day.',
    );
  }

  // Rule: a booking may not START on a public holiday. Reject it by name.
  if (holidayByDate.has(start)) {
    throw new LeaveValidationError(
      `Leave cannot start on a public holiday: ${holidayByDate.get(start)}.`,
    );
  }

  // Rule: no overlap with the user's existing leave.
  for (const e of args.existing) {
    if (rangesOverlap(start, end, e.date_start, e.date_end)) {
      throw new LeaveValidationError(
        'This request overlaps an existing booking.',
      );
    }
  }

  // Per-type frequency limit (e.g. one Free half-day per month, one Birthday per year).
  if (type.limit_period && type.limit_count != null) {
    const periodOf = (d: string) =>
      type.limit_period === 'month'
        ? dayjs(d).format('YYYY-MM')
        : dayjs(d).format('YYYY');
    const thisPeriod = periodOf(start);
    const usedInPeriod = args.sameTypeLeaves.filter(
      (l) => periodOf(l.date_start) === thisPeriod,
    ).length;
    if (usedInPeriod >= type.limit_count) {
      const word = type.limit_period === 'month' ? 'month' : 'year';
      throw new LeaveValidationError(
        `You have already booked a ${type.name} this ${word}.`,
      );
    }
  }

  // Compute cost.
  let workingDays: number;
  if (type.half_day) {
    workingDays = 0.5;
  } else {
    workingDays = countWorkingDays(start, end, holidaySet, week);
    // Partial first/last days reduce the cost by half a day each, but only
    // when that day is itself a working day. The start is already validated
    // to be a working day; guard the end day explicitly.
    const endIsWorking = isWorkingDay(end, week) && !holidaySet.has(end);
    if (start === end) {
      if (dayPartStart !== DAY_WHOLE) workingDays -= 0.5;
    } else {
      if (dayPartStart === DAY_AFTERNOON) workingDays -= 0.5;
      if (dayPartEnd === DAY_MORNING && endIsWorking) workingDays -= 0.5;
    }
    if (workingDays <= 0) {
      throw new LeaveValidationError(
        'The selected range contains no working days.',
      );
    }
  }

  // Balance check for allowance-deducting types.
  if (type.deducts_allowance && workingDays > args.remainingAllowance) {
    throw new LeaveValidationError(
      `Insufficient allowance: ${workingDays} day(s) requested but only ${args.remainingAllowance} remaining.`,
    );
  }

  return { workingDays, start, end, dayPartStart, dayPartEnd };
}
