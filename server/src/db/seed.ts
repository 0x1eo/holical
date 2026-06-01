import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'node:url';
import { pool, query } from './pool.js';
import { migrate } from './migrate.js';

// Production seed: the minimum configuration a fresh install needs.
// No demo users and no public holidays are created; an admin adds those later.
// An initial admin is bootstrapped only if ADMIN_EMAIL + ADMIN_PASSWORD are set.

export const LEAVE_TYPES = [
  {
    name: 'Annual Leave',
    color: '#2563eb',
    deducts_allowance: true,
    auto_approve: false, // routed to a supervisor for approval
    half_day: false,
    single_day: false,
    limit_period: null as string | null,
    limit_count: null as number | null,
    sort_order: 1,
  },
  {
    name: 'Free half-day',
    color: '#16a34a',
    deducts_allowance: false,
    auto_approve: true,
    half_day: true,
    single_day: true,
    limit_period: 'month',
    limit_count: 1,
    sort_order: 2,
  },
  {
    name: 'Birthday',
    color: '#9333ea',
    deducts_allowance: false,
    auto_approve: true,
    half_day: false,
    single_day: true,
    limit_period: 'year',
    limit_count: 1,
    sort_order: 3,
  },
];

export async function seed(): Promise<void> {
  // Company (single row).
  await query(
    `INSERT INTO company (id, name, default_allowance, country, timezone)
     VALUES (1, $1, 22, 'GB', 'Europe/London')
     ON CONFLICT (id) DO NOTHING`,
    [process.env.COMPANY_NAME ?? 'My Company'],
  );

  // Company-wide default schedule: Mon–Fri working, weekend off.
  await query(
    `INSERT INTO schedules (user_id, mon, tue, wed, thu, fri, sat, sun)
     VALUES (NULL, 1,1,1,1,1,0,0)
     ON CONFLICT DO NOTHING`,
  );

  for (const lt of LEAVE_TYPES) {
    await query(
      `INSERT INTO leave_types
        (name, color, deducts_allowance, auto_approve, half_day, single_day, limit_period, limit_count, sort_order)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       ON CONFLICT (name) DO UPDATE SET
        color=EXCLUDED.color, deducts_allowance=EXCLUDED.deducts_allowance,
        auto_approve=EXCLUDED.auto_approve, half_day=EXCLUDED.half_day,
        single_day=EXCLUDED.single_day, limit_period=EXCLUDED.limit_period,
        limit_count=EXCLUDED.limit_count, sort_order=EXCLUDED.sort_order`,
      [
        lt.name, lt.color, lt.deducts_allowance, lt.auto_approve, lt.half_day,
        lt.single_day, lt.limit_period, lt.limit_count, lt.sort_order,
      ],
    );
  }

  // Optional: bootstrap the first admin from the environment.
  await bootstrapAdmin();
}

async function bootstrapAdmin(): Promise<void> {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) return;
  const name = process.env.ADMIN_NAME ?? 'Administrator';
  const hash = await bcrypt.hash(password, 10);
  await query(
    `INSERT INTO users (email, name, password_hash, is_admin, auto_approve, allowance, start_date)
     VALUES ($1,$2,$3,TRUE,TRUE,22, CURRENT_DATE)
     ON CONFLICT (email) DO UPDATE SET
       name=EXCLUDED.name, password_hash=EXCLUDED.password_hash, is_admin=TRUE`,
    [email, name, hash],
  );
  console.log(`Admin account ensured: ${email}`);
}

const isMain = process.argv[1] === fileURLToPath(import.meta.url);
if (isMain) {
  (async () => {
    await migrate();
    await seed();
    if (!process.env.ADMIN_EMAIL) {
      console.log(
        'Seed complete (clean install). Set ADMIN_EMAIL + ADMIN_PASSWORD to bootstrap an admin,\n' +
          'or configure OIDC and sign in via SSO.',
      );
    } else {
      console.log('Seed complete.');
    }
    await pool.end();
  })().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
