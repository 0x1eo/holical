export interface User {
  id: number;
  email: string;
  name: string;
  is_admin: boolean;
  is_manager?: boolean;
  auto_approve: boolean;
  allowance: number | null;
  department_id: number | null;
  start_date: string;
  end_date: string | null;
  activated: boolean;
}

export interface UserListItem extends User {
  department_name: string | null;
}

export interface LeaveType {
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

export interface Leave {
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
  working_days: string;
  status: string;
  note: string | null;
  department_id?: number | null;
  department_name?: string | null;
}

export interface Balance {
  year: number;
  nominal: number;
  base: number;
  employment: number;
  adjustment: number;
  carriedOver: number;
  allowance: number;
  used: number;
  remaining: number;
}

export interface TypeUsage {
  name: string;
  color: string;
  used: number;
  cap: number | null;
}

export interface DashboardStats {
  balance: Balance;
  byType: TypeUsage[];
  supervisors: string[];
  department: string | null;
}

export interface Holiday {
  id?: number;
  name: string;
  date: string;
}

export interface Department {
  id: number;
  name: string;
  allowance: string;
  include_public_holidays: boolean;
  min_present: number;
  boss_id: number | null;
  boss_name: string | null;
  user_count: number;
  supervisor_ids: number[];
}

export interface Company {
  id: number;
  name: string;
  country: string;
  timezone: string;
  date_format: string;
  default_allowance: number;
  carry_over: number;
  is_team_view_hidden: boolean;
  share_all_absences: boolean;
  is_readonly: boolean;
  company_wide_message: string | null;
  integration_api_token?: string | null;
  brand_color: string;
  accent_color: string;
  daily_digest_enabled: boolean;
  daily_digest_recipients: string | null;
}

export interface Feed {
  id: number;
  feed_type: string;
  name: string | null;
  department_id: number | null;
  token: string;
  url: string;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
  const isJson = res.headers.get('content-type')?.includes('json');
  const body = isJson ? await res.json() : null;
  if (!res.ok) {
    throw new ApiError(res.status, body?.error ?? `Request failed (${res.status})`);
  }
  return body as T;
}

let holidaysCache: Promise<{ holidays: Holiday[] }> | null = null;
function invalidateHolidays() {
  holidaysCache = null;
}

export const api = {
  authConfig: () => req<{ oidcEnabled: boolean }>('/auth/config'),
  branding: () => req<{ name: string; brand_color: string; accent_color: string }>('/branding'),
  me: () => req<{ user: User }>('/me'),
  login: (email: string, password: string) =>
    req<{ user: User }>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  logout: () => req<{ ok: true }>('/auth/logout', { method: 'POST' }),
  forgotPassword: (email: string) =>
    req<{ ok: true }>('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) }),
  resetPassword: (token: string, password: string) =>
    req<{ ok: true }>('/auth/reset-password', { method: 'POST', body: JSON.stringify({ token, password }) }),

  leaveTypes: () => req<{ leaveTypes: LeaveType[] }>('/leave-types'),
  holidays: () => {
    if (!holidaysCache) {
      holidaysCache = req<{ holidays: Holiday[] }>('/holidays').catch((e) => {
        holidaysCache = null; // don't cache a rejected promise
        throw e;
      });
    }
    return holidaysCache;
  },
  leaves: () => req<{ leaves: Leave[] }>('/leaves'),
  balance: (year: number) => req<DashboardStats>(`/balance?year=${year}`),
  book: (p: { leaveTypeId: number; start: string; end: string; dayPartStart?: number; dayPartEnd?: number; note?: string }) =>
    req<{ leave: Leave; balance: Balance }>('/leaves', { method: 'POST', body: JSON.stringify(p) }),
  deleteLeave: (id: number) => req<{ ok: true }>(`/leaves/${id}`, { method: 'DELETE' }),

  requests: () => req<{ mine: Leave[]; toApprove: Leave[] }>('/requests'),
  approve: (id: number, comment?: string) =>
    req<{ leave: Leave }>(`/leaves/${id}/approve`, { method: 'POST', body: JSON.stringify({ comment }) }),
  reject: (id: number, comment?: string) =>
    req<{ leave: Leave }>(`/leaves/${id}/reject`, { method: 'POST', body: JSON.stringify({ comment }) }),
  cancel: (id: number) => req<{ leave: Leave }>(`/leaves/${id}/cancel`, { method: 'POST', body: '{}' }),
  revoke: (id: number) => req<{ leave: Leave }>(`/leaves/${id}/revoke`, { method: 'POST', body: '{}' }),
  comments: (id: number) => req<{ comments: any[] }>(`/leaves/${id}/comments`),
  addComment: (id: number, comment: string) =>
    req<{ comments: any[] }>(`/leaves/${id}/comments`, { method: 'POST', body: JSON.stringify({ comment }) }),

  team: (start: string, end: string) =>
    req<{ hidden: boolean; members: any[]; leaves: any[] }>(`/team?start=${start}&end=${end}`),
  teamDepartments: () =>
    req<{ departments: { id: number; name: string }[] }>('/team/departments'),
  teamOverview: (department?: number) =>
    req<{ teams: any[]; weekStart: string; weekEnd: string }>(
      `/team/overview${department ? `?department=${department}` : ''}`,
    ),
  feeds: () => req<{ feeds: Feed[] }>('/feeds'),
  createFeed: (type: 'calendar' | 'teamview', name?: string, departmentId?: number) =>
    req<{ feed: Feed }>('/feeds', { method: 'POST', body: JSON.stringify({ type, name, departmentId }) }),
  deleteFeed: (id: number) => req<{ ok: true }>(`/feeds/${id}`, { method: 'DELETE' }),

  company: () => req<{ company: Company }>('/company'),
  updateCompany: (patch: Partial<Company>) =>
    req<{ company: Company }>('/company', { method: 'PUT', body: JSON.stringify(patch) }),
  testEmail: () =>
    req<{ to: string; smtpEnabled: boolean; delivered: boolean; logged: boolean; error: string | null }>(
      '/company/test-email',
      { method: 'POST', body: '{}' },
    ),
  genIntegrationToken: () =>
    req<{ integration_api_token: string }>('/company/integration-token', { method: 'POST', body: '{}' }),
  clearIntegrationToken: () =>
    req<{ ok: true }>('/company/integration-token', { method: 'DELETE' }),

  departments: () => req<{ departments: Department[] }>('/departments'),
  createDepartment: (p: any) => req<{ department: Department }>('/departments', { method: 'POST', body: JSON.stringify(p) }),
  updateDepartment: (id: number, p: any) =>
    req<{ department: Department }>(`/departments/${id}`, { method: 'PUT', body: JSON.stringify(p) }),
  setSupervisors: (id: number, userIds: number[]) =>
    req<{ department: Department }>(`/departments/${id}/supervisors`, { method: 'PUT', body: JSON.stringify({ userIds }) }),
  deleteDepartment: (id: number) => req<{ ok: true }>(`/departments/${id}`, { method: 'DELETE' }),

  users: () => req<{ users: UserListItem[] }>('/users'),
  createUser: (p: any) => req<{ user: User }>('/users', { method: 'POST', body: JSON.stringify(p) }),
  updateUser: (id: number, p: any) => req<{ user: User }>(`/users/${id}`, { method: 'PUT', body: JSON.stringify(p) }),
  deleteUser: (id: number) => req<{ ok: true }>(`/users/${id}`, { method: 'DELETE' }),
  setAllowanceAdjustment: (id: number, year: number, adjustment: number) =>
    req<{ balance: Balance }>(`/users/${id}/allowance`, { method: 'PUT', body: JSON.stringify({ year, adjustment }) }),

  createHoliday: (name: string, date: string) =>
    req<{ holiday: Holiday }>('/holidays', { method: 'POST', body: JSON.stringify({ name, date }) })
      .then((r) => (invalidateHolidays(), r)),
  deleteHoliday: (id: number) =>
    req<{ ok: true }>(`/holidays/${id}`, { method: 'DELETE' }).then((r) => (invalidateHolidays(), r)),
  importHolidays: (country: string, year: number) =>
    req<{ imported: number; holidays: Holiday[] }>(`/holidays/import?country=${country}&year=${year}`, { method: 'POST', body: '{}' })
      .then((r) => (invalidateHolidays(), r)),

  createLeaveType: (p: any) => req<{ leaveType: LeaveType }>('/leave-types', { method: 'POST', body: JSON.stringify(p) }),
  updateLeaveType: (id: number, p: any) => req<{ leaveType: LeaveType }>(`/leave-types/${id}`, { method: 'PUT', body: JSON.stringify(p) }),
  deleteLeaveType: (id: number) => req<{ ok: true }>(`/leave-types/${id}`, { method: 'DELETE' }),

  schedule: (userId?: number) => req<{ company: any; user: any }>(`/schedule${userId ? `?userId=${userId}` : ''}`),
  updateCompanySchedule: (days: any) => req<{ schedule: any }>('/schedule/company', { method: 'PUT', body: JSON.stringify(days) }),
  updateUserSchedule: (id: number, days: any) => req<{ schedule: any }>(`/schedule/user/${id}`, { method: 'PUT', body: JSON.stringify(days) }),
  deleteUserSchedule: (id: number) => req<{ ok: true }>(`/schedule/user/${id}`, { method: 'DELETE' }),
  carryOver: (fromYear: number) => req<{ results: any[] }>(`/allowance/carry-over?fromYear=${fromYear}`, { method: 'POST', body: '{}' }),

  reportAllowance: (year: number, department?: number) =>
    req<{ rows: any[] }>(`/reports/allowance?year=${year}${department ? `&department=${department}` : ''}`),
  reportLeaves: (start: string, end: string, department?: number) =>
    req<{ rows: any[] }>(`/reports/leaves?start=${start}&end=${end}${department ? `&department=${department}` : ''}`),
  audit: (entityType?: string) => req<{ audit: any[] }>(`/audit${entityType ? `?entityType=${entityType}` : ''}`),
  emailAudit: () => req<{ emails: any[] }>('/audit/email'),
};

export const DAY_PARTS = [
  { value: 1, label: 'All day' },
  { value: 2, label: 'Morning' },
  { value: 3, label: 'Afternoon' },
];
