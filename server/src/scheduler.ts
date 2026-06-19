import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc.js';
import timezone from 'dayjs/plugin/timezone.js';
import { getCompany } from './company/repo.js';
import { sendDailyAbsenceDigest } from './email/digest.js';

dayjs.extend(utc);
dayjs.extend(timezone);

const DIGEST_HOUR = 9;
let timer: ReturnType<typeof setTimeout> | null = null;

// Milliseconds until the next 09:00 in the company timezone. Recomputed on each
// fire, so it stays correct across DST changes. Falls back to server-local time
// if the configured timezone is missing or invalid.
async function msUntilNextRun(): Promise<number> {
  let tz = 'UTC';
  try {
    tz = (await getCompany()).timezone || 'UTC';
  } catch {
    /* default UTC */
  }
  let now = dayjs();
  try {
    now = dayjs().tz(tz);
  } catch {
    /* invalid tz -> server local */
  }
  let next = now.hour(DIGEST_HOUR).minute(0).second(0).millisecond(0);
  if (!next.isAfter(now)) next = next.add(1, 'day');
  return next.diff(now);
}

function scheduleNext() {
  void msUntilNextRun().then((ms) => {
    timer = setTimeout(run, ms);
  });
}

async function run() {
  try {
    await sendDailyAbsenceDigest();
  } catch (err) {
    console.error('[digest] send failed:', err);
  }
  scheduleNext();
}

export function startDailyDigestScheduler(): void {
  if (timer) return;
  scheduleNext();
}

export function stopDailyDigestScheduler(): void {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
}
