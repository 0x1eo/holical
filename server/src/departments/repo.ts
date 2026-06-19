import { query, withTransaction } from '../db/pool.js';

export interface Department {
  id: number;
  name: string;
  allowance: string;
  include_public_holidays: boolean;
  is_accrued_allowance: boolean;
  min_present: number;
  boss_id: number | null;
  sort_order: number;
}

export interface DepartmentPolicy {
  id: number;
  name: string;
  include_public_holidays: boolean;
  is_accrued_allowance: boolean;
  min_present: number;
}

// Cheap fetch of the booking-relevant department policy (no member counts).
export async function getDepartmentPolicy(id: number): Promise<DepartmentPolicy | null> {
  const { rows } = await query<DepartmentPolicy>(
    `SELECT id, name, include_public_holidays, is_accrued_allowance, min_present
       FROM departments WHERE id=$1`,
    [id],
  );
  return rows[0] ?? null;
}

export interface DepartmentView extends Department {
  boss_name: string | null;
  user_count: number;
  supervisor_ids: number[];
}

export async function listDepartments(): Promise<DepartmentView[]> {
  const { rows } = await query<any>(
    `SELECT d.*,
            b.name AS boss_name,
            (SELECT COUNT(*) FROM users u WHERE u.department_id = d.id)::int AS user_count,
            COALESCE(
              (SELECT array_agg(ds.user_id) FROM department_supervisors ds WHERE ds.department_id = d.id),
              '{}'
            ) AS supervisor_ids
       FROM departments d
       LEFT JOIN users b ON b.id = d.boss_id
      ORDER BY d.sort_order, d.name`,
  );
  return rows;
}

export async function getDepartment(id: number): Promise<DepartmentView | null> {
  const rows = await listDepartments();
  return rows.find((d) => d.id === id) ?? null;
}

export async function createDepartment(input: {
  name: string;
  allowance?: number;
  boss_id?: number | null;
  include_public_holidays?: boolean;
  is_accrued_allowance?: boolean;
  min_present?: number;
}): Promise<Department> {
  const { rows } = await query<Department>(
    `INSERT INTO departments (name, allowance, boss_id, include_public_holidays, is_accrued_allowance, min_present)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
    [
      input.name,
      input.allowance ?? 22,
      input.boss_id ?? null,
      input.include_public_holidays ?? true,
      input.is_accrued_allowance ?? false,
      input.min_present ?? 0,
    ],
  );
  return rows[0];
}

const EDITABLE = [
  'name',
  'allowance',
  'boss_id',
  'include_public_holidays',
  'is_accrued_allowance',
  'min_present',
  'sort_order',
] as const;

export async function updateDepartment(
  id: number,
  patch: Partial<Record<(typeof EDITABLE)[number], unknown>>,
): Promise<Department | null> {
  const sets: string[] = [];
  const params: unknown[] = [];
  for (const key of EDITABLE) {
    if (key in patch) {
      params.push(patch[key]);
      sets.push(`${key} = $${params.length}`);
    }
  }
  if (!sets.length) {
    const { rows } = await query<Department>('SELECT * FROM departments WHERE id=$1', [id]);
    return rows[0] ?? null;
  }
  params.push(id);
  const { rows } = await query<Department>(
    `UPDATE departments SET ${sets.join(', ')} WHERE id=$${params.length} RETURNING *`,
    params,
  );
  return rows[0] ?? null;
}

export async function countUsersInDepartment(id: number): Promise<number> {
  const { rows } = await query<{ c: string }>(
    'SELECT COUNT(*) AS c FROM users WHERE department_id=$1',
    [id],
  );
  return Number(rows[0].c);
}

export async function deleteDepartment(id: number): Promise<boolean> {
  const { rowCount } = await query('DELETE FROM departments WHERE id=$1', [id]);
  return (rowCount ?? 0) > 0;
}

export async function setSupervisors(
  departmentId: number,
  userIds: number[],
): Promise<void> {
  await withTransaction(async (client) => {
    await client.query('DELETE FROM department_supervisors WHERE department_id=$1', [
      departmentId,
    ]);
    for (const uid of userIds) {
      await client.query(
        `INSERT INTO department_supervisors (department_id, user_id)
         VALUES ($1,$2) ON CONFLICT DO NOTHING`,
        [departmentId, uid],
      );
    }
  });
}

export async function approversForUser(userId: number): Promise<number[]> {
  const { rows } = await query<{ approver_id: number }>(
    `SELECT d.boss_id AS approver_id
       FROM users u JOIN departments d ON d.id = u.department_id
      WHERE u.id=$1 AND d.boss_id IS NOT NULL
     UNION
     SELECT ds.user_id AS approver_id
       FROM users u JOIN department_supervisors ds ON ds.department_id = u.department_id
      WHERE u.id=$1`,
    [userId],
  );
  return rows.map((r) => r.approver_id).filter((id) => id !== userId);
}

// Departments a user manages: where they are the boss or a supervisor.
export async function departmentsManagedBy(userId: number): Promise<number[]> {
  const { rows } = await query<{ id: number }>(
    `SELECT d.id FROM departments d WHERE d.boss_id = $1
     UNION
     SELECT ds.department_id AS id FROM department_supervisors ds WHERE ds.user_id = $1`,
    [userId],
  );
  return rows.map((r) => r.id);
}

export async function canApprove(
  approverId: number,
  subjectUserId: number,
): Promise<boolean> {
  if (approverId === subjectUserId) return false;
  const approvers = await approversForUser(subjectUserId);
  return approvers.includes(approverId);
}
