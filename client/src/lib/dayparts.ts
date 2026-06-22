// Day-part helpers shared by the calendars so half-day bookings render the same
// way everywhere: morning on the left, afternoon on the right.

export const DAY_WHOLE = 1;
export const DAY_MORNING = 2;
export const DAY_AFTERNOON = 3;

export type Half = 'full' | 'am' | 'pm';

export interface DayPartLeave {
  date_start: string;
  date_end: string;
  day_part_start: number;
  day_part_end: number;
}

/**
 * Which portion of `dateIso` a leave occupies. Only the boundary days of a
 * multi-day range can be partial — an afternoon start frees that morning, a
 * morning end frees that afternoon. Interior and whole-day bookings are full.
 */
export function leaveHalfOn(l: DayPartLeave, dateIso: string): Half {
  const isStart = dateIso === l.date_start;
  const isEnd = dateIso === l.date_end;
  if (isStart && isEnd) {
    if (l.day_part_start === DAY_MORNING) return 'am';
    if (l.day_part_start === DAY_AFTERNOON) return 'pm';
    return 'full';
  }
  if (isStart) return l.day_part_start === DAY_AFTERNOON ? 'pm' : 'full';
  if (isEnd) return l.day_part_end === DAY_MORNING ? 'am' : 'full';
  return 'full';
}

export interface DaySlots<T> {
  full?: T;
  am?: T;
  pm?: T;
}

/** Sort a day's leaves into full / morning / afternoon slots for rendering. */
export function splitDayLeaves<T extends DayPartLeave>(
  leaves: T[],
  dateIso: string,
): DaySlots<T> {
  const slots: DaySlots<T> = {};
  for (const l of leaves) {
    const half = leaveHalfOn(l, dateIso);
    if (half === 'full') slots.full = l;
    else if (half === 'am') slots.am = l;
    else slots.pm = l;
  }
  return slots;
}

export function hasAnyLeave<T>(slots: DaySlots<T>): boolean {
  return !!(slots.full || slots.am || slots.pm);
}
