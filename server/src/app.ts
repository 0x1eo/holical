import express, { type Express } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';
import { sessionMiddleware } from './auth/session.js';
import { loadUser } from './auth/middleware.js';
import { authRouter } from './routes/auth.js';
import { leaveRouter } from './routes/leave.js';
import { adminRouter } from './routes/admin.js';
import { usersRouter } from './routes/users.js';
import { configRouter } from './routes/config.js';
import { reportsRouter } from './routes/reports.js';
import { teamRouter } from './routes/team.js';
import { feedRouter } from './routes/feed.js';
import { integrationRouter } from './integration/router.js';

export function createApp(): Express {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json());
  app.use(sessionMiddleware());
  app.use(loadUser);

  app.get('/api/health', (_req, res) => res.json({ ok: true }));

  app.use('/api', authRouter);
  app.use('/api', leaveRouter);
  app.use('/api', adminRouter);
  app.use('/api', configRouter);
  app.use('/api', reportsRouter);
  app.use('/api', teamRouter);
  app.use('/api/users', usersRouter);

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Not found.' });
  });

  app.use('/integration/v1', integrationRouter);

  app.use('/feed', feedRouter);

  const dist = config.clientDist;
  const indexHtml = path.join(dist, 'index.html');

  app.use(express.static(dist));

  app.get(/^(?!\/api\/).*/, (req, res, next) => {
    if (req.method !== 'GET') return next();
    if (fs.existsSync(indexHtml)) {
      return res.sendFile(indexHtml);
    }
    res
      .status(200)
      .type('html')
      .send(
        '<!doctype html><html><head><meta charset="utf-8"><title>HoliCal</title></head><body><div id="app"></div><p>HoliCal client build not found. Run the client build.</p></body></html>',
      );
  });

  return app;
}
