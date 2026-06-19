-- users.department_id and departments.boss_id are intentionally NOT DB-level FKs (circular reference); app layer maintains integrity.

CREATE TABLE IF NOT EXISTS company (
  id            SERIAL PRIMARY KEY,
  name          TEXT NOT NULL DEFAULT 'My Company',
  country       TEXT NOT NULL DEFAULT 'PT',
  timezone      TEXT NOT NULL DEFAULT 'Europe/Lisbon',
  date_format   TEXT NOT NULL DEFAULT 'YYYY-MM-DD',
  default_allowance     NUMERIC(5,1) NOT NULL DEFAULT 22,
  carry_over            NUMERIC(5,1) NOT NULL DEFAULT 0,
  is_team_view_hidden   BOOLEAN NOT NULL DEFAULT FALSE,
  share_all_absences    BOOLEAN NOT NULL DEFAULT FALSE,
  is_readonly           BOOLEAN NOT NULL DEFAULT FALSE,
  company_wide_message  TEXT,
  integration_api_token TEXT,
  brand_color   TEXT NOT NULL DEFAULT '#2552a0',
  accent_color  TEXT NOT NULL DEFAULT '#0e7490',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL,
  password_hash TEXT,                        -- null for OIDC-only accounts
  oidc_sub      TEXT UNIQUE,
  is_admin      BOOLEAN NOT NULL DEFAULT FALSE,
  auto_approve  BOOLEAN NOT NULL DEFAULT FALSE,
  allowance     NUMERIC(5,1),                -- per-user override; null -> dept/company
  department_id INTEGER,                      -- soft ref -> departments.id (no FK)
  start_date    DATE NOT NULL DEFAULT '2026-01-01',
  end_date      DATE,
  activated     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS departments (
  id            SERIAL PRIMARY KEY,
  name          TEXT NOT NULL,
  allowance     NUMERIC(5,1) NOT NULL DEFAULT 22,
  include_public_holidays BOOLEAN NOT NULL DEFAULT TRUE,
  is_accrued_allowance    BOOLEAN NOT NULL DEFAULT FALSE,
  boss_id       INTEGER,                      -- soft ref -> users.id (no FK)
  sort_order    INTEGER NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS department_supervisors (
  department_id INTEGER NOT NULL REFERENCES departments(id) ON DELETE CASCADE,
  user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (department_id, user_id)
);

CREATE TABLE IF NOT EXISTS leave_types (
  id               SERIAL PRIMARY KEY,
  name             TEXT NOT NULL UNIQUE,
  color            TEXT NOT NULL DEFAULT '#2563eb',
  deducts_allowance BOOLEAN NOT NULL DEFAULT TRUE,
  auto_approve     BOOLEAN NOT NULL DEFAULT TRUE,
  half_day         BOOLEAN NOT NULL DEFAULT FALSE,
  single_day       BOOLEAN NOT NULL DEFAULT FALSE,
  limit_period     TEXT,                            -- 'month' | 'year' | null
  limit_count      INTEGER,
  sort_order       INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public_holidays (
  id    SERIAL PRIMARY KEY,
  name  TEXT NOT NULL,
  date  DATE NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS leaves (
  id            SERIAL PRIMARY KEY,
  user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  leave_type_id INTEGER NOT NULL REFERENCES leave_types(id),
  date_start    DATE NOT NULL,
  date_end      DATE NOT NULL,
  day_part_start SMALLINT NOT NULL DEFAULT 1, -- 1 all, 2 morning, 3 afternoon
  day_part_end   SMALLINT NOT NULL DEFAULT 1,
  working_days  NUMERIC(5,1) NOT NULL,
  status        TEXT NOT NULL DEFAULT 'approved', -- new|approved|rejected|pended_revoke|canceled
  note          TEXT,
  approver_id   INTEGER REFERENCES users(id),
  decided_at    TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (date_end >= date_start)
);

-- user_id IS NULL row is the company-wide default. Weekday values: 1 whole, 0 non-working, 2 morning, 3 afternoon.
CREATE TABLE IF NOT EXISTS schedules (
  id      SERIAL PRIMARY KEY,
  user_id INTEGER UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  mon SMALLINT NOT NULL DEFAULT 1,
  tue SMALLINT NOT NULL DEFAULT 1,
  wed SMALLINT NOT NULL DEFAULT 1,
  thu SMALLINT NOT NULL DEFAULT 1,
  fri SMALLINT NOT NULL DEFAULT 1,
  sat SMALLINT NOT NULL DEFAULT 0,
  sun SMALLINT NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_schedule_company
  ON schedules ((user_id IS NULL)) WHERE user_id IS NULL;

CREATE TABLE IF NOT EXISTS user_allowance_adjustments (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  year        INTEGER NOT NULL,
  adjustment  NUMERIC(5,1) NOT NULL DEFAULT 0,
  carried_over NUMERIC(5,1) NOT NULL DEFAULT 0,
  UNIQUE (user_id, year)
);

CREATE TABLE IF NOT EXISTS comments (
  id          SERIAL PRIMARY KEY,
  entity_type TEXT NOT NULL,       -- 'LEAVE'
  entity_id   INTEGER NOT NULL,
  user_id     INTEGER REFERENCES users(id) ON DELETE SET NULL,
  comment     TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit (
  id          SERIAL PRIMARY KEY,
  entity_type TEXT NOT NULL,       -- 'USER' | 'LEAVE' | 'COMPANY' | 'DEPARTMENT'
  entity_id   INTEGER NOT NULL,
  attribute   TEXT NOT NULL,
  old_value   TEXT,
  new_value   TEXT,
  by_user_id  INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS email_audit (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER REFERENCES users(id) ON DELETE SET NULL,
  email       TEXT NOT NULL,
  subject     TEXT NOT NULL,
  body        TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS user_feeds (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token      TEXT NOT NULL UNIQUE,
  feed_type  TEXT NOT NULL,        -- 'calendar' | 'teamview'
  name       TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS password_resets (
  token      TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_leaves_user ON leaves(user_id);
CREATE INDEX IF NOT EXISTS idx_leaves_dates ON leaves(date_start, date_end);
CREATE INDEX IF NOT EXISTS idx_users_department ON users(department_id);
CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit(entity_type, entity_id);

-- New columns must be added here too: CREATE TABLE above is a no-op on existing installs.
ALTER TABLE company ADD COLUMN IF NOT EXISTS brand_color  TEXT NOT NULL DEFAULT '#2552a0';
ALTER TABLE company ADD COLUMN IF NOT EXISTS accent_color TEXT NOT NULL DEFAULT '#0e7490';
ALTER TABLE user_feeds ADD COLUMN IF NOT EXISTS department_id INTEGER;
ALTER TABLE departments ADD COLUMN IF NOT EXISTS min_present INTEGER NOT NULL DEFAULT 0;
ALTER TABLE company ADD COLUMN IF NOT EXISTS daily_digest_enabled BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE company ADD COLUMN IF NOT EXISTS daily_digest_recipients TEXT;
