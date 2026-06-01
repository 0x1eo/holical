import { config } from '../config.js';
import { query } from '../db/pool.js';
import { sendMail, btn } from './send.js';
import { approversForUser } from '../departments/repo.js';
import type { LeaveRow } from '../leave/service.js';

async function emailsForUsers(ids: number[]): Promise<{ id: number; email: string }[]> {
  if (!ids.length) return [];
  const { rows } = await query<{ id: number; email: string }>(
    'SELECT id, email FROM users WHERE id = ANY($1)',
    [ids],
  );
  return rows;
}

function dates(leave: LeaveRow): string {
  return leave.date_start === leave.date_end
    ? leave.date_start
    : `${leave.date_start} → ${leave.date_end}`;
}

export async function notifyNewUser(user: {
  id: number;
  email: string;
  name: string;
  password?: string;
}): Promise<void> {
  const creds = user.password
    ? `<p>Your temporary password is <strong>${user.password}</strong> — please change it after signing in.</p>`
    : `<p>Sign in using your single sign-on provider.</p>`;
  await sendMail({
    to: user.email,
    userId: user.id,
    subject: 'Welcome to HoliCal',
    title: `Welcome, ${user.name}`,
    body: `<p>An account has been created for you on HoliCal.</p>${creds}${btn(config.baseUrl + '/login', 'Open HoliCal')}`,
  });
}

export async function notifyLeaveRequested(
  leave: LeaveRow,
  requester: { id: number; email: string; name: string },
): Promise<void> {
  const auto = leave.status === 'approved';
  // Requester confirmation.
  await sendMail({
    to: requester.email,
    userId: requester.id,
    subject: auto ? 'Your leave is booked' : 'Your leave request was submitted',
    title: auto ? 'Leave booked' : 'Request submitted',
    body: `<p>Your <strong>${leave.type_name}</strong> for <strong>${dates(leave)}</strong> (${Number(leave.working_days)} day(s)) ${
      auto ? 'has been approved.' : 'is awaiting approval.'
    }</p>${btn(config.baseUrl + '/requests', 'View requests')}`,
  });

  if (auto) return;
  // Notify approvers.
  const approverIds = await approversForUser(requester.id);
  for (const a of await emailsForUsers(approverIds)) {
    await sendMail({
      to: a.email,
      userId: a.id,
      subject: `${requester.name} requested time off`,
      title: 'A request needs your decision',
      body: `<p><strong>${requester.name}</strong> requested <strong>${leave.type_name}</strong> for <strong>${dates(leave)}</strong> (${Number(leave.working_days)} day(s)).</p>${btn(config.baseUrl + '/requests', 'Review request')}`,
    });
  }
}

export async function notifyLeaveDecision(
  leave: LeaveRow,
  requester: { id: number; email: string },
  decision: 'approved' | 'rejected' | 'canceled',
  byName: string,
): Promise<void> {
  const verb =
    decision === 'approved' ? 'approved' : decision === 'rejected' ? 'rejected' : 'cancelled';
  await sendMail({
    to: requester.email,
    userId: requester.id,
    subject: `Your leave was ${verb}`,
    title: `Leave ${verb}`,
    body: `<p>Your <strong>${leave.type_name}</strong> for <strong>${dates(leave)}</strong> was <strong>${verb}</strong> by ${byName}.</p>${btn(config.baseUrl + '/requests', 'View requests')}`,
  });
}

export async function notifyPasswordReset(
  user: { id: number; email: string },
  token: string,
): Promise<void> {
  const link = `${config.baseUrl}/reset-password?token=${token}`;
  await sendMail({
    to: user.email,
    userId: user.id,
    subject: 'Reset your HoliCal password',
    title: 'Password reset',
    body: `<p>We received a request to reset your password. This link expires in 1 hour.</p>${btn(link, 'Reset password')}<p style="color:#8a7d68;font-size:13px">If you didn't request this, you can ignore this email.</p>`,
  });
}
