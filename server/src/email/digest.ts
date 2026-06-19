import dayjs from 'dayjs';
import { query } from '../db/pool.js';
import { getCompany } from '../company/repo.js';
import { sendMail } from './send.js';

const ACTIVE_STATUSES = ['new', 'approved', 'pended_revoke'];

interface DigestRow {
  user_name: string;
  department_name: string | null;
  type_name: string;
  date_start: string;
  date_end: string;
}

export interface AbsenceDigest {
  to: string;
  subject: string;
  title: string;
  body: string;
}

// Builds the "who is off on <date>" email, grouped by team. Returns null when
// the digest is disabled or no recipients are configured, so callers can skip.
export async function buildAbsenceDigest(dateIso: string): Promise<AbsenceDigest | null> {
  const company = await getCompany();
  if (!company.daily_digest_enabled) return null;
  const recipients = (company.daily_digest_recipients ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (!recipients.length) return null;

  const { rows } = await query<DigestRow>(
    `SELECT u.name AS user_name, d.name AS department_name, lt.name AS type_name,
            l.date_start, l.date_end
       FROM leaves l
       JOIN users u ON u.id = l.user_id
       JOIN leave_types lt ON lt.id = l.leave_type_id
       LEFT JOIN departments d ON d.id = u.department_id
      WHERE l.status = ANY($1) AND l.date_start <= $2 AND l.date_end >= $2
      ORDER BY d.name NULLS FIRST, u.name`,
    [ACTIVE_STATUSES, dateIso],
  );

  const pretty = dayjs(dateIso).format('dddd, D MMMM YYYY');
  let body: string;
  if (!rows.length) {
    body = `<p>Nobody is scheduled to be away on <strong>${pretty}</strong>.</p>`;
  } else {
    const groups = new Map<string, DigestRow[]>();
    for (const r of rows) {
      const key = r.department_name ?? 'No team';
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(r);
    }
    const parts = [`<p><strong>${rows.length}</strong> away on <strong>${pretty}</strong>:</p>`];
    for (const [dept, items] of groups) {
      parts.push(`<p style="margin:14px 0 4px;font-weight:700">${dept}</p>`);
      parts.push('<ul style="margin:0;padding-left:18px">');
      for (const it of items) {
        const until = it.date_start === it.date_end ? '' : ` (until ${it.date_end})`;
        parts.push(`<li>${it.user_name} - ${it.type_name}${until}</li>`);
      }
      parts.push('</ul>');
    }
    body = parts.join('');
  }

  return {
    to: recipients.join(', '),
    subject: `Who is off on ${dayjs(dateIso).format('D MMM')}`,
    title: `Time off for ${pretty}`,
    body,
  };
}

// Sends the digest for the given day (defaults to today). Returns false when
// there was nothing to send.
export async function sendDailyAbsenceDigest(dateIso?: string): Promise<boolean> {
  const date = dateIso ?? dayjs().format('YYYY-MM-DD');
  const digest = await buildAbsenceDigest(date);
  if (!digest) return false;
  await sendMail({
    to: digest.to,
    subject: digest.subject,
    title: digest.title,
    body: digest.body,
  });
  return true;
}
