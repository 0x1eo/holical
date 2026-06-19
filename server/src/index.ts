import { createApp } from './app.js';
import { config } from './config.js';
import { pool } from './db/pool.js';
import { startDailyDigestScheduler, stopDailyDigestScheduler } from './scheduler.js';

const app = createApp();

const server = app.listen(config.port, () => {
  console.log(`HoliCal server listening on http://localhost:${config.port}`);
  if (config.oidc.enabled) {
    console.log(`OIDC enabled (issuer: ${config.oidc.issuer})`);
  }
  startDailyDigestScheduler();
});

async function shutdown() {
  stopDailyDigestScheduler();
  server.close();
  await pool.end();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
