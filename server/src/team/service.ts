import { query } from '../db/pool.js';
import { findById, type User } from '../users/repo.js';
import { getCompany } from '../company/repo.js';

const VISIBLE_STATUSES = ['new', 'approved', 'pended_revoke'];

export interface TeamMember {
  id: number;
  name: string;
  department_id: number | null;
  department_name: string | null;
}

export async function teamMembers(viewer: User): Promise<TeamMember[]> {
  const company = await getCompany();
  const all = viewer.is_admin || company.share_all_absences;
  const params: unknown[] = [];
  let where = 'WHERE u.activated = TRUE';
  if (!all) {
    if (viewer.department_id == null) {
      params.push(viewer.id);
      where += ` AND u.id = $${params.length}`;
    } else {
      params.push(viewer.department_id);
      where += ` AND u.department_id = $${params.length}`;
    }
  }
  const { rows } = await query<TeamMember>(
    `SELECT u.id, u.name, u.department_id, d.name AS department_name
       FROM users u LEFT JOIN departments d ON d.id = u.department_id
      ${where} ORDER BY u.name`,
    params,
  );
  return rows;
}

export interface VisibleDepartment {
  id: number;
  name: string;
}

// Distinct departments present in the viewer's visible roster. Derived from
// teamMembers so it respects share_all_absences and works for non-admins,
// without exposing departments the viewer cannot otherwise see.
export async function visibleDepartments(viewer: User): Promise<VisibleDepartment[]> {
  const members = await teamMembers(viewer);
  const seen = new Map<number, string>();
  for (const m of members) {
    if (m.department_id != null && !seen.has(m.department_id)) {
      seen.set(m.department_id, m.department_name ?? `Team ${m.department_id}`);
    }
  }
  return [...seen.entries()]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export interface TeamLeave {
  id: number;
  user_id: number;
  user_name: string;
  type_name: string;
  color: string;
  date_start: string;
  date_end: string;
  day_part_start: number;
  day_part_end: number;
  status: string;
}

export async function leavesForUsers(
  userIds: number[],
  start: string,
  end: string,
): Promise<TeamLeave[]> {
  if (!userIds.length) return [];
  const { rows } = await query<TeamLeave>(
    `SELECT l.id, l.user_id, u.name AS user_name, lt.name AS type_name, lt.color,
            l.date_start, l.date_end, l.day_part_start, l.day_part_end, l.status
       FROM leaves l
       JOIN users u ON u.id = l.user_id
       JOIN leave_types lt ON lt.id = l.leave_type_id
      WHERE l.user_id = ANY($1)
        AND l.status = ANY($2)
        AND l.date_start <= $4 AND l.date_end >= $3
      ORDER BY l.date_start`,
    [userIds, VISIBLE_STATUSES, start, end],
  );
  return rows;
}

export interface TeamView {
  hidden: boolean;
  members: TeamMember[];
  leaves: TeamLeave[];
}

export async function getTeamView(
  viewer: User,
  start: string,
  end: string,
): Promise<TeamView> {
  const company = await getCompany();
  if (company.is_team_view_hidden && !viewer.is_admin) {
    return { hidden: true, members: [], leaves: [] };
  }
  const members = await teamMembers(viewer);
  const leaves = await leavesForUsers(members.map((m) => m.id), start, end);
  return { hidden: false, members, leaves };
}

export async function userLeavesForFeed(userId: number, start: string, end: string) {
  return leavesForUsers([userId], start, end);
}

export async function teamLeavesForFeedOwner(
  feedOwnerId: number,
  start: string,
  end: string,
  departmentId?: number | null,
) {
  const owner = await findById(feedOwnerId);
  if (!owner) return [];
  let members = await teamMembers(owner);
  // Intersect with the requested team; a feed can never widen the owner's scope.
  if (departmentId != null) {
    members = members.filter((m) => m.department_id === departmentId);
  }
  return leavesForUsers(members.map((m) => m.id), start, end);
}
