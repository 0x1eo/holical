import { Router } from 'express';
import dayjs from 'dayjs';
import { z } from 'zod';
import { requireAuth } from '../auth/middleware.js';
import { getTeamView, visibleDepartments, leavesForUsers } from '../team/service.js';
import { createFeed, deleteFeed, listFeeds } from '../feeds/repo.js';
import { listDepartments, departmentsManagedBy } from '../departments/repo.js';
import { getBalance } from '../leave/service.js';
import { query } from '../db/pool.js';
import { config } from '../config.js';

export const teamRouter = Router();

teamRouter.get('/team', requireAuth, async (req, res) => {
  const year = dayjs().year();
  const start = String(req.query.start ?? `${year}-01-01`);
  const end = String(req.query.end ?? `${year}-12-31`);
  res.json(await getTeamView(req.currentUser!, start, end));
});

teamRouter.get('/team/departments', requireAuth, async (req, res) => {
  res.json({ departments: await visibleDepartments(req.currentUser!) });
});

// Read-only manager dashboard: per-team allowance summaries plus who is away in
// the next 7 days. Admins see every team; managers see the teams they run.
teamRouter.get('/team/overview', requireAuth, async (req, res) => {
  const viewer = req.currentUser!;
  const all = await listDepartments();
  let accessibleIds: number[];
  if (viewer.is_admin) {
    accessibleIds = all.map((d) => d.id);
  } else {
    accessibleIds = await departmentsManagedBy(viewer.id);
    if (!accessibleIds.length) {
      return res.status(403).json({ error: 'You do not manage any teams.' });
    }
  }
  const filter = req.query.department ? Number(req.query.department) : null;
  if (filter != null) accessibleIds = accessibleIds.filter((id) => id === filter);

  const year = dayjs().year();
  const weekStart = dayjs().format('YYYY-MM-DD');
  const weekEnd = dayjs().add(6, 'day').format('YYYY-MM-DD');

  const teams = [];
  for (const id of accessibleIds) {
    const dept = all.find((d) => d.id === id);
    if (!dept) continue;
    const { rows: memberRows } = await query<{ id: number; name: string }>(
      'SELECT id, name FROM users WHERE department_id=$1 AND activated=TRUE ORDER BY name',
      [id],
    );
    const members = [];
    for (const m of memberRows) {
      const bal = await getBalance(m.id, year);
      members.push({
        id: m.id,
        name: m.name,
        allowance: bal.allowance,
        used: bal.used,
        remaining: bal.remaining,
      });
    }
    const outThisWeek = await leavesForUsers(memberRows.map((m) => m.id), weekStart, weekEnd);
    teams.push({ department: { id: dept.id, name: dept.name }, members, outThisWeek });
  }
  res.json({ teams, weekStart, weekEnd });
});

teamRouter.get('/feeds', requireAuth, async (req, res) => {
  const feeds = await listFeeds(req.currentUser!.id);
  res.json({
    feeds: feeds.map((f) => ({
      ...f,
      url: `${config.baseUrl}/feed/${f.token}/ical.ics`,
    })),
  });
});

teamRouter.post('/feeds', requireAuth, async (req, res) => {
  const parsed = z
    .object({
      type: z.enum(['calendar', 'teamview']),
      name: z.string().max(100).optional(),
      departmentId: z.number().int().positive().optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid feed.' });
  const feed = await createFeed(
    req.currentUser!.id,
    parsed.data.type,
    parsed.data.name,
    parsed.data.departmentId,
  );
  res.status(201).json({
    feed: { ...feed, url: `${config.baseUrl}/feed/${feed.token}/ical.ics` },
  });
});

teamRouter.delete('/feeds/:id', requireAuth, async (req, res) => {
  const ok = await deleteFeed(req.currentUser!.id, Number(req.params.id));
  if (!ok) return res.status(404).json({ error: 'Feed not found.' });
  res.json({ ok: true });
});
