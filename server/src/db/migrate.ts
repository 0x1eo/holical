import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from './pool.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Drop in dependency-safe order (children before parents).
const TABLES = [
  'password_resets',
  'user_feeds',
  'email_audit',
  'audit',
  'comments',
  'user_allowance_adjustments',
  'schedules',
  'leaves',
  'department_supervisors',
  'public_holidays',
  'leave_types',
  'departments',
  'users',
  'company',
];

export async function dropAll(): Promise<void> {
  for (const t of TABLES) {
    await pool.query(`DROP TABLE IF EXISTS ${t} CASCADE`);
  }
  // session table created by connect-pg-simple
  await pool.query('DROP TABLE IF EXISTS "session" CASCADE');
}

export async function migrate(): Promise<void> {
  const sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await pool.query(sql);
}

// Run directly: `tsx src/db/migrate.ts [--reset]`
const isMain = process.argv[1] === fileURLToPath(import.meta.url);
if (isMain) {
  const reset = process.argv.includes('--reset');
  (async () => {
    if (reset) {
      console.log('Dropping existing tables…');
      await dropAll();
    }
    await migrate();
    console.log('Migration complete.');
    await pool.end();
  })().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
