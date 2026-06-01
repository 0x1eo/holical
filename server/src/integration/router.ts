import { Router, type Request, type Response, type NextFunction } from 'express';
import dayjs from 'dayjs';
import { getCompany } from '../company/repo.js';
import { allowanceReport, leavesReport } from '../reports/service.js';
import { listAudit } from '../audit/repo.js';

export const integrationRouter = Router();

// Bearer-token auth against the company's integration_api_token.
async function bearerAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization ?? '';
  const match = /^Bearer\s+(.+)$/i.exec(header);
  const token = match?.[1]?.trim();
  const company = await getCompany();
  if (!company.integration_api_token) {
    return res.status(503).json({ error: 'Integration API is not enabled.' });
  }
  if (!token || token !== company.integration_api_token) {
    return res.status(401).json({ error: 'Invalid or missing API token.' });
  }
  next();
}

integrationRouter.use(bearerAuth);

integrationRouter.get('/', (_req, res) => res.json({ ok: true }));

integrationRouter.get('/report/allowance', async (req, res) => {
  const year = Number(req.query.year) || dayjs().year();
  const dept = req.query.department ? Number(req.query.department) : undefined;
  res.json({ year, rows: await allowanceReport(year, dept) });
});

integrationRouter.get('/report/absence', async (req, res) => {
  const year = dayjs().year();
  const start = String(req.query.start ?? `${year}-01-01`);
  const end = String(req.query.end ?? `${year}-12-31`);
  const dept = req.query.department ? Number(req.query.department) : undefined;
  res.json({ start, end, rows: await leavesReport(start, end, dept) });
});

integrationRouter.get('/audit', async (req, res) => {
  const limit = Math.min(500, Number(req.query.limit) || 100);
  res.json({ audit: await listAudit({ limit }) });
});
