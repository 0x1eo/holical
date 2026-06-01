import bcrypt from 'bcryptjs';
import { query } from '../db/pool.js';
import { config } from '../config.js';

export interface User {
  id: number;
  email: string;
  name: string;
  password_hash: string | null;
  oidc_sub: string | null;
  is_admin: boolean;
  auto_approve: boolean;
  allowance: number | null; // per-user override; null -> department/company
  department_id: number | null;
  start_date: string;
  end_date: string | null;
  activated: boolean;
  created_at: string;
}

export type PublicUser = Omit<User, 'password_hash'>;

export function toPublic(u: User): PublicUser {
  const { password_hash, ...rest } = u;
  return rest;
}

export async function findById(id: number): Promise<User | null> {
  const { rows } = await query<User>('SELECT * FROM users WHERE id=$1', [id]);
  return rows[0] ?? null;
}

export async function findByEmail(email: string): Promise<User | null> {
  const { rows } = await query<User>(
    'SELECT * FROM users WHERE lower(email)=lower($1)',
    [email],
  );
  return rows[0] ?? null;
}

export async function findByOidcSub(sub: string): Promise<User | null> {
  const { rows } = await query<User>('SELECT * FROM users WHERE oidc_sub=$1', [
    sub,
  ]);
  return rows[0] ?? null;
}

/**
 * Effective base annual allowance for a user:
 * per-user override -> department allowance -> company default.
 */
export async function effectiveAllowance(user: User): Promise<number> {
  if (user.allowance != null) return Number(user.allowance);
  if (user.department_id != null) {
    const { rows } = await query<{ allowance: string }>(
      'SELECT allowance FROM departments WHERE id=$1',
      [user.department_id],
    );
    if (rows[0]) return Number(rows[0].allowance);
  }
  const { rows } = await query<{ default_allowance: string }>(
    'SELECT default_allowance FROM company WHERE id=1',
  );
  return Number(rows[0]?.default_allowance ?? 22);
}

export async function verifyPassword(
  user: User,
  password: string,
): Promise<boolean> {
  if (!user.password_hash) return false;
  return bcrypt.compare(password, user.password_hash);
}

export interface UserListItem extends Omit<User, 'password_hash'> {
  department_name: string | null;
}

export async function listUsers(): Promise<UserListItem[]> {
  const { rows } = await query<UserListItem & { password_hash?: string }>(
    `SELECT u.id, u.email, u.name, u.oidc_sub, u.is_admin, u.auto_approve,
            u.allowance, u.department_id, u.start_date, u.end_date, u.activated,
            u.created_at, d.name AS department_name
       FROM users u LEFT JOIN departments d ON d.id = u.department_id
      ORDER BY u.name`,
  );
  return rows as UserListItem[];
}

export async function countAdmins(): Promise<number> {
  const { rows } = await query<{ c: string }>(
    'SELECT COUNT(*) AS c FROM users WHERE is_admin = TRUE AND activated = TRUE',
  );
  return Number(rows[0].c);
}

export async function createUser(input: {
  email: string;
  name: string;
  password?: string | null;
  is_admin?: boolean;
  auto_approve?: boolean;
  allowance?: number | null;
  department_id?: number | null;
  start_date?: string;
}): Promise<User> {
  const hash = input.password ? await bcrypt.hash(input.password, 10) : null;
  const { rows } = await query<User>(
    `INSERT INTO users (email, name, password_hash, is_admin, auto_approve, allowance, department_id, start_date)
     VALUES ($1,$2,$3,$4,$5,$6,$7, COALESCE($8, CURRENT_DATE))
     RETURNING *`,
    [
      input.email,
      input.name,
      hash,
      input.is_admin ?? false,
      input.auto_approve ?? false,
      input.allowance ?? null,
      input.department_id ?? null,
      input.start_date ?? null,
    ],
  );
  return rows[0];
}

const USER_EDITABLE = [
  'name',
  'email',
  'is_admin',
  'auto_approve',
  'allowance',
  'department_id',
  'start_date',
  'end_date',
  'activated',
] as const;

export async function updateUser(
  id: number,
  patch: Partial<Record<(typeof USER_EDITABLE)[number], unknown>> & {
    password?: string;
  },
): Promise<User | null> {
  const sets: string[] = [];
  const params: unknown[] = [];
  for (const key of USER_EDITABLE) {
    if (key in patch) {
      params.push(patch[key]);
      sets.push(`${key} = $${params.length}`);
    }
  }
  if (patch.password) {
    params.push(await bcrypt.hash(patch.password, 10));
    sets.push(`password_hash = $${params.length}`);
  }
  if (!sets.length) return findById(id);
  params.push(id);
  const { rows } = await query<User>(
    `UPDATE users SET ${sets.join(', ')} WHERE id=$${params.length} RETURNING *`,
    params,
  );
  return rows[0] ?? null;
}

export async function deleteUser(id: number): Promise<boolean> {
  const { rowCount } = await query('DELETE FROM users WHERE id=$1', [id]);
  return (rowCount ?? 0) > 0;
}

export async function searchUsers(q: string): Promise<UserListItem[]> {
  const { rows } = await query<UserListItem>(
    `SELECT u.id, u.email, u.name, u.oidc_sub, u.is_admin, u.auto_approve,
            u.allowance, u.department_id, u.start_date, u.end_date, u.activated,
            u.created_at, d.name AS department_name
       FROM users u LEFT JOIN departments d ON d.id = u.department_id
      WHERE u.email ILIKE $1 OR u.name ILIKE $1
      ORDER BY u.name LIMIT 20`,
    [`%${q}%`],
  );
  return rows;
}

/** Find a user by OIDC subject; link by email or auto-provision on first login. */
export async function upsertOidcUser(claims: {
  sub: string;
  email?: string;
  name?: string;
}): Promise<User | null> {
  const bySub = await findByOidcSub(claims.sub);
  if (bySub) return bySub;

  if (claims.email) {
    const byEmail = await findByEmail(claims.email);
    if (byEmail) {
      const { rows } = await query<User>(
        'UPDATE users SET oidc_sub=$1 WHERE id=$2 RETURNING *',
        [claims.sub, byEmail.id],
      );
      return rows[0];
    }
  }

  if (!config.oidc.autoProvision) return null;

  const email = claims.email ?? `${claims.sub}@oidc.local`;
  const name = claims.name ?? claims.email ?? 'OIDC User';
  const { rows } = await query<User>(
    `INSERT INTO users (email, name, oidc_sub, allowance)
     VALUES ($1,$2,$3,$4) RETURNING *`,
    [email, name, claims.sub, config.defaultAllowance],
  );
  return rows[0];
}
