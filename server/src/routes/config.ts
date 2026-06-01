import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireAdmin } from '../auth/middleware.js';
import { query } from '../db/pool.js';
import { getCompany } from '../company/repo.js';
import { defaultHolidays, SUPPORTED_COUNTRIES } from '../data/holidays.js';
import {
  getCompanySchedule,
  getUserSchedule,
  updateCompanySchedule,
  upsertUserSchedule,
  deleteUserSchedule,
} from '../schedule/repo.js';
import { getBalance } from '../leave/service.js';
import { setAdjustment, setCarriedOver } from '../users/allowance.js';
import { listUsers } from '../users/repo.js';
import { recordAudit } from '../audit/repo.js';

export const configRouter = Router();

// =================== Bank / public holidays ===================

const holidaySchema = z.object({
  name: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

configRouter.post('/holidays', requireAdmin, async (req, res) => {
  const parsed = holidaySchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid holiday.' });
  const { rows } = await query(
    `INSERT INTO public_holidays (name, date) VALUES ($1,$2)
     ON CONFLICT (date) DO UPDATE SET name=EXCLUDED.name RETURNING *`,
    [parsed.data.name, parsed.data.date],
  );
  res.status(201).json({ holiday: rows[0] });
});

configRouter.put('/holidays/:id', requireAdmin, async (req, res) => {
  const parsed = holidaySchema.partial().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid holiday.' });
  const { rows } = await query(
    `UPDATE public_holidays SET
       name = COALESCE($1, name), date = COALESCE($2, date)
     WHERE id=$3 RETURNING *`,
    [parsed.data.name ?? null, parsed.data.date ?? null, Number(req.params.id)],
  );
  if (!rows[0]) return res.status(404).json({ error: 'Holiday not found.' });
  res.json({ holiday: rows[0] });
});

configRouter.delete('/holidays/:id', requireAdmin, async (req, res) => {
  const { rowCount } = await query('DELETE FROM public_holidays WHERE id=$1', [
    Number(req.params.id),
  ]);
  if (!rowCount) return res.status(404).json({ error: 'Holiday not found.' });
  res.json({ ok: true });
});

configRouter.post('/holidays/import', requireAdmin, async (req, res) => {
  const year = Number(req.query.year ?? req.body?.year) || new Date().getUTCFullYear();
  const company = await getCompany();
  const country = String(req.query.country ?? req.body?.country ?? company.country);
  const items = defaultHolidays(country, year);
  for (const h of items) {
    await query(
      `INSERT INTO public_holidays (name, date) VALUES ($1,$2)
       ON CONFLICT (date) DO NOTHING`,
      [h.name, h.date],
    );
  }
  const { rows } = await query('SELECT id, name, date FROM public_holidays ORDER BY date');
  res.json({ imported: items.length, country, supported: SUPPORTED_COUNTRIES, holidays: rows });
});

// =================== Leave types ===================

const leaveTypeSchema = z.object({
  name: z.string().min(1),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  deducts_allowance: z.boolean().optional(),
  auto_approve: z.boolean().optional(),
  half_day: z.boolean().optional(),
  single_day: z.boolean().optional(),
  limit_period: z.enum(['month', 'year']).nullable().optional(),
  limit_count: z.number().int().positive().nullable().optional(),
  sort_order: z.number().int().optional(),
});

configRouter.post('/leave-types', requireAdmin, async (req, res) => {
  const parsed = leaveTypeSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid leave type.' });
  const d = parsed.data;
  const { rows } = await query(
    `INSERT INTO leave_types
       (name, color, deducts_allowance, auto_approve, half_day, single_day, limit_period, limit_count, sort_order)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
    [
      d.name, d.color ?? '#2563eb', d.deducts_allowance ?? true,
      d.auto_approve ?? true, d.half_day ?? false, d.single_day ?? false,
      d.limit_period ?? null, d.limit_count ?? null, d.sort_order ?? 0,
    ],
  ).catch((e) => {
    if (String(e).includes('unique')) return { rows: [] } as any;
    throw e;
  });
  if (!rows[0]) return res.status(409).json({ error: 'A leave type with that name exists.' });
  res.status(201).json({ leaveType: rows[0] });
});

configRouter.put('/leave-types/:id', requireAdmin, async (req, res) => {
  const parsed = leaveTypeSchema.partial().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid leave type.' });
  const fields = Object.keys(parsed.data) as (keyof typeof parsed.data)[];
  if (!fields.length) return res.status(400).json({ error: 'Nothing to update.' });
  const sets = fields.map((f, i) => `${f} = $${i + 2}`);
  const { rows } = await query(
    `UPDATE leave_types SET ${sets.join(', ')} WHERE id=$1 RETURNING *`,
    [Number(req.params.id), ...fields.map((f) => parsed.data[f])],
  );
  if (!rows[0]) return res.status(404).json({ error: 'Leave type not found.' });
  res.json({ leaveType: rows[0] });
});

configRouter.delete('/leave-types/:id', requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const { rows } = await query<{ c: string }>(
    'SELECT COUNT(*) AS c FROM leaves WHERE leave_type_id=$1',
    [id],
  );
  if (Number(rows[0].c) > 0) {
    return res.status(409).json({ error: 'Cannot delete a leave type that is in use.' });
  }
  const { rowCount } = await query('DELETE FROM leave_types WHERE id=$1', [id]);
  if (!rowCount) return res.status(404).json({ error: 'Leave type not found.' });
  res.json({ ok: true });
});

// =================== Work schedules ===================

const scheduleSchema = z.object({
  mon: z.number().int().min(0).max(3).optional(),
  tue: z.number().int().min(0).max(3).optional(),
  wed: z.number().int().min(0).max(3).optional(),
  thu: z.number().int().min(0).max(3).optional(),
  fri: z.number().int().min(0).max(3).optional(),
  sat: z.number().int().min(0).max(3).optional(),
  sun: z.number().int().min(0).max(3).optional(),
});

configRouter.get('/schedule', requireAuth, async (req, res) => {
  const company = await getCompanySchedule();
  const userId = req.query.userId ? Number(req.query.userId) : req.currentUser!.id;
  // Non-admins can only read their own schedule.
  const target = req.currentUser!.is_admin ? userId : req.currentUser!.id;
  const user = await getUserSchedule(target);
  res.json({ company, user });
});

configRouter.put('/schedule/company', requireAdmin, async (req, res) => {
  const parsed = scheduleSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid schedule.' });
  res.json({ schedule: await updateCompanySchedule(parsed.data) });
});

configRouter.put('/schedule/user/:id', requireAdmin, async (req, res) => {
  const parsed = scheduleSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid schedule.' });
  res.json({ schedule: await upsertUserSchedule(Number(req.params.id), parsed.data) });
});

configRouter.delete('/schedule/user/:id', requireAdmin, async (req, res) => {
  await deleteUserSchedule(Number(req.params.id));
  res.json({ ok: true });
});

// =================== Allowance adjustment + carry-over ===================

configRouter.put('/users/:id/allowance', requireAdmin, async (req, res) => {
  const parsed = z
    .object({ year: z.number().int(), adjustment: z.number() })
    .safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid adjustment.' });
  await setAdjustment(Number(req.params.id), parsed.data.year, parsed.data.adjustment);
  await recordAudit({
    entityType: 'USER',
    entityId: Number(req.params.id),
    attribute: `allowance_adjustment_${parsed.data.year}`,
    newValue: parsed.data.adjustment,
    byUserId: req.currentUser!.id,
  });
  res.json({ balance: await getBalance(Number(req.params.id), parsed.data.year) });
});

// Carry remaining allowance from `fromYear` into `fromYear+1`, capped by the
// company carry-over limit. Runs for every user.
configRouter.post('/allowance/carry-over', requireAdmin, async (req, res) => {
  const fromYear = Number(req.query.fromYear ?? req.body?.fromYear) || new Date().getUTCFullYear() - 1;
  const company = await getCompany();
  const cap = Number(company.carry_over);
  const users = await listUsers();
  const results: { userId: number; carried: number }[] = [];
  for (const u of users) {
    const bal = await getBalance(u.id, fromYear);
    const carried = Math.max(0, Math.min(cap, bal.remaining));
    await setCarriedOver(u.id, fromYear + 1, carried);
    results.push({ userId: u.id, carried });
  }
  res.json({ fromYear, toYear: fromYear + 1, cap, results });
});
