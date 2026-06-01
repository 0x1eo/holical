import { query } from '../db/pool.js';
import { getBalance } from '../leave/service.js';

export interface AllowanceReportRow {
  user_id: number;
  name: string;
  email: string;
  department: string | null;
  allowance: number;
  used: number;
  remaining: number;
}

export async function allowanceReport(
  year: number,
  departmentId?: number,
): Promise<AllowanceReportRow[]> {
  const params: unknown[] = [];
  let where = 'WHERE u.activated = TRUE';
  if (departmentId) {
    params.push(departmentId);
    where += ` AND u.department_id = $${params.length}`;
  }
  const { rows } = await query<{
    id: number;
    name: string;
    email: string;
    department: string | null;
  }>(
    `SELECT u.id, u.name, u.email, d.name AS department
       FROM users u LEFT JOIN departments d ON d.id = u.department_id
      ${where}
      ORDER BY u.name`,
    params,
  );
  const out: AllowanceReportRow[] = [];
  for (const u of rows) {
    const bal = await getBalance(u.id, year);
    out.push({
      user_id: u.id,
      name: u.name,
      email: u.email,
      department: u.department,
      allowance: bal.allowance,
      used: bal.used,
      remaining: bal.remaining,
    });
  }
  return out;
}

export interface LeaveReportRow {
  id: number;
  name: string;
  email: string;
  department: string | null;
  type: string;
  date_start: string;
  date_end: string;
  working_days: string;
  status: string;
}

export async function leavesReport(
  start: string,
  end: string,
  departmentId?: number,
): Promise<LeaveReportRow[]> {
  const params: unknown[] = [start, end];
  let where =
    'WHERE l.date_start <= $2 AND l.date_end >= $1 AND l.status <> \'rejected\' AND l.status <> \'canceled\'';
  if (departmentId) {
    params.push(departmentId);
    where += ` AND u.department_id = $${params.length}`;
  }
  const { rows } = await query<LeaveReportRow>(
    `SELECT l.id, u.name, u.email, d.name AS department,
            lt.name AS type, l.date_start, l.date_end, l.working_days, l.status
       FROM leaves l
       JOIN users u ON u.id = l.user_id
       JOIN leave_types lt ON lt.id = l.leave_type_id
       LEFT JOIN departments d ON d.id = u.department_id
      ${where}
      ORDER BY l.date_start, u.name`,
    params,
  );
  return rows;
}
