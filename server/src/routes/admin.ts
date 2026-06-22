import { Router } from 'express';
import { randomBytes } from 'node:crypto';
import dayjs from 'dayjs';
import { z } from 'zod';
import { requireAuth, requireAdmin } from '../auth/middleware.js';
import { getCompany, updateCompany, setIntegrationToken } from '../company/repo.js';
import { sendMail } from '../email/send.js';
import { config } from '../config.js';
import {
  createDepartment,
  deleteDepartment,
  getDepartment,
  listDepartments,
  setSupervisors,
  updateDepartment,
  countUsersInDepartment,
} from '../departments/repo.js';
import { auditChanges, recordAudit } from '../audit/repo.js';

export const adminRouter = Router();

adminRouter.get('/company', requireAuth, async (req, res) => {
  const c = await getCompany();
  const safe: Record<string, unknown> = {
    id: c.id,
    name: c.name,
    country: c.country,
    timezone: c.timezone,
    date_format: c.date_format,
    default_allowance: Number(c.default_allowance),
    carry_over: Number(c.carry_over),
    is_team_view_hidden: c.is_team_view_hidden,
    share_all_absences: c.share_all_absences,
    is_readonly: c.is_readonly,
    company_wide_message: c.company_wide_message,
    brand_color: c.brand_color,
    accent_color: c.accent_color,
    daily_digest_enabled: c.daily_digest_enabled,
    daily_digest_recipients: c.daily_digest_recipients,
  };
  if (req.currentUser!.is_admin) {
    safe.integration_api_token = c.integration_api_token;
  }
  res.json({ company: safe });
});

const companySchema = z.object({
  name: z.string().min(1).optional(),
  country: z.string().min(2).max(3).optional(),
  timezone: z.string().min(1).optional(),
  date_format: z.string().min(1).optional(),
  default_allowance: z.number().min(0).max(366).optional(),
  carry_over: z.number().min(0).max(366).optional(),
  is_team_view_hidden: z.boolean().optional(),
  share_all_absences: z.boolean().optional(),
  is_readonly: z.boolean().optional(),
  company_wide_message: z.string().max(2000).nullable().optional(),
  brand_color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  accent_color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  daily_digest_enabled: z.boolean().optional(),
  daily_digest_recipients: z.string().max(2000).nullable().optional(),
});

adminRouter.put('/company', requireAdmin, async (req, res) => {
  const parsed = companySchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid settings.' });
  const before = await getCompany();
  const after = await updateCompany(parsed.data);
  await auditChanges(
    'COMPANY',
    1,
    before as any,
    after as any,
    Object.keys(parsed.data),
    req.currentUser!.id,
  );
  res.json({ company: after });
});

// Sends a mock email so an admin can confirm outgoing email works. Goes to the
// configured digest recipients if any, otherwise to the requesting admin.
adminRouter.post('/company/test-email', requireAdmin, async (req, res) => {
  const company = await getCompany();
  const configured = (company.daily_digest_recipients ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const to = configured.length ? configured.join(', ') : req.currentUser!.email;
  const when = dayjs().format('D MMM YYYY HH:mm');
  const result = await sendMail({
    to,
    userId: req.currentUser!.id,
    subject: 'HoliCal test email',
    title: 'Test email',
    body: `<p>This is a test message from HoliCal, sent at <strong>${when}</strong>.</p>
           <p>If it reached your inbox, outgoing email is working and the daily
           absence summary will be delivered at 09:00 in the company timezone.</p>`,
  });
  res.json({
    to,
    smtpEnabled: config.smtp.enabled,
    delivered: result.delivered,
    logged: result.logged,
    error: result.error ?? null,
  });
});

adminRouter.post('/company/integration-token', requireAdmin, async (_req, res) => {
  const token = randomBytes(24).toString('hex');
  await setIntegrationToken(token);
  res.json({ integration_api_token: token });
});

adminRouter.delete('/company/integration-token', requireAdmin, async (_req, res) => {
  await setIntegrationToken(null);
  res.json({ ok: true });
});

adminRouter.get('/departments', requireAuth, async (_req, res) => {
  res.json({ departments: await listDepartments() });
});

const deptSchema = z.object({
  name: z.string().min(1),
  allowance: z.number().min(0).max(366).optional(),
  boss_id: z.number().int().positive().nullable().optional(),
  include_public_holidays: z.boolean().optional(),
  min_present: z.number().int().min(0).max(366).optional(),
});

adminRouter.post('/departments', requireAdmin, async (req, res) => {
  const parsed = deptSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid department.' });
  const dept = await createDepartment(parsed.data);
  await recordAudit({
    entityType: 'DEPARTMENT',
    entityId: dept.id,
    attribute: 'created',
    newValue: dept.name,
    byUserId: req.currentUser!.id,
  });
  res.status(201).json({ department: dept });
});

adminRouter.put('/departments/:id', requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const parsed = deptSchema.partial().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid department.' });
  const before = await getDepartment(id);
  if (!before) return res.status(404).json({ error: 'Department not found.' });
  const dept = await updateDepartment(id, parsed.data);
  await auditChanges(
    'DEPARTMENT',
    id,
    before as any,
    dept as any,
    Object.keys(parsed.data),
    req.currentUser!.id,
  );
  res.json({ department: dept });
});

adminRouter.put('/departments/:id/supervisors', requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const parsed = z.object({ userIds: z.array(z.number().int().positive()) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid supervisors.' });
  if (!(await getDepartment(id))) return res.status(404).json({ error: 'Department not found.' });
  await setSupervisors(id, parsed.data.userIds);
  res.json({ department: await getDepartment(id) });
});

adminRouter.delete('/departments/:id', requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (await countUsersInDepartment(id)) {
    return res
      .status(409)
      .json({ error: 'Cannot delete a department that still has members.' });
  }
  const ok = await deleteDepartment(id);
  if (!ok) return res.status(404).json({ error: 'Department not found.' });
  res.json({ ok: true });
});
