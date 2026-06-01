import { Router } from 'express';
import dayjs from 'dayjs';
import { requireAdmin } from '../auth/middleware.js';
import { allowanceReport, leavesReport } from '../reports/service.js';
import { listAudit } from '../audit/repo.js';
import { query } from '../db/pool.js';
import { toCsv } from '../util/csv.js';

export const reportsRouter = Router();

function sendMaybeCsv(
  req: any,
  res: any,
  rows: any[],
  columns: string[],
  filename: string,
) {
  if (String(req.query.format) === 'csv') {
    res
      .type('text/csv')
      .setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.send(toCsv(rows, columns));
  }
  res.json({ rows });
}

reportsRouter.get('/reports/allowance', requireAdmin, async (req, res) => {
  const year = Number(req.query.year) || dayjs().year();
  const dept = req.query.department ? Number(req.query.department) : undefined;
  const rows = await allowanceReport(year, dept);
  sendMaybeCsv(
    req,
    res,
    rows,
    ['name', 'email', 'department', 'allowance', 'used', 'remaining'],
    `allowance-${year}.csv`,
  );
});

reportsRouter.get('/reports/leaves', requireAdmin, async (req, res) => {
  const year = dayjs().year();
  const start = String(req.query.start ?? `${year}-01-01`);
  const end = String(req.query.end ?? `${year}-12-31`);
  const dept = req.query.department ? Number(req.query.department) : undefined;
  const rows = await leavesReport(start, end, dept);
  sendMaybeCsv(
    req,
    res,
    rows,
    ['name', 'email', 'department', 'type', 'date_start', 'date_end', 'working_days', 'status'],
    `leaves-${start}_${end}.csv`,
  );
});

// --- Audit views ---

reportsRouter.get('/audit', requireAdmin, async (req, res) => {
  const entityType = req.query.entityType ? String(req.query.entityType) : undefined;
  const limit = Math.min(500, Number(req.query.limit) || 100);
  const offset = Number(req.query.offset) || 0;
  res.json({ audit: await listAudit({ entityType, limit, offset }) });
});

reportsRouter.get('/audit/email', requireAdmin, async (req, res) => {
  const limit = Math.min(500, Number(req.query.limit) || 100);
  const offset = Number(req.query.offset) || 0;
  const { rows } = await query(
    `SELECT ea.id, ea.email, ea.subject, ea.created_at, u.name AS user_name
       FROM email_audit ea LEFT JOIN users u ON u.id = ea.user_id
      ORDER BY ea.created_at DESC
      LIMIT $1 OFFSET $2`,
    [limit, offset],
  );
  res.json({ emails: rows });
});
