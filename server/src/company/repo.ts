import { query } from '../db/pool.js';

export interface Company {
  id: number;
  name: string;
  country: string;
  timezone: string;
  date_format: string;
  default_allowance: string;
  carry_over: string;
  is_team_view_hidden: boolean;
  share_all_absences: boolean;
  is_readonly: boolean;
  company_wide_message: string | null;
  integration_api_token: string | null;
  brand_color: string;
  accent_color: string;
  daily_digest_enabled: boolean;
  daily_digest_recipients: string | null;
  created_at: string;
}

export async function getCompany(): Promise<Company> {
  const { rows } = await query<Company>('SELECT * FROM company WHERE id=1');
  return rows[0];
}

const EDITABLE = [
  'name',
  'country',
  'timezone',
  'date_format',
  'default_allowance',
  'carry_over',
  'is_team_view_hidden',
  'share_all_absences',
  'is_readonly',
  'company_wide_message',
  'brand_color',
  'accent_color',
  'daily_digest_enabled',
  'daily_digest_recipients',
] as const;

export async function updateCompany(
  patch: Partial<Record<(typeof EDITABLE)[number], unknown>>,
): Promise<Company> {
  const sets: string[] = [];
  const params: unknown[] = [];
  for (const key of EDITABLE) {
    if (key in patch) {
      params.push(patch[key]);
      sets.push(`${key} = $${params.length}`);
    }
  }
  if (!sets.length) return getCompany();
  await query(`UPDATE company SET ${sets.join(', ')} WHERE id=1`, params);
  return getCompany();
}

export async function setIntegrationToken(token: string | null): Promise<void> {
  await query('UPDATE company SET integration_api_token=$1 WHERE id=1', [token]);
}
