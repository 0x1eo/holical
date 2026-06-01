// Runs once before the whole suite: build a clean schema + seed in the test DB.
import { dropAll, migrate } from '../src/db/migrate.js';
import { seed } from '../src/db/seed.js';
import { seedTestData } from './fixtures.js';
import { pool } from '../src/db/pool.js';

export default async function setup() {
  await dropAll();
  await migrate();
  await seed();
  await seedTestData();
  await pool.end();
}
