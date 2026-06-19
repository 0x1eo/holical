import { Router } from 'express';
import dayjs from 'dayjs';
import { z } from 'zod';
import { requireAuth } from '../auth/middleware.js';
import { getTeamView, visibleDepartments } from '../team/service.js';
import { createFeed, deleteFeed, listFeeds } from '../feeds/repo.js';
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
