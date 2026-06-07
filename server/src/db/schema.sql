-- HoliCal schema (single-company install). migrate.ts can drop & recreate.
-- NOTE: users.department_id and departments.boss_id are intentionally NOT
-- DB-level foreign keys (they reference each other circularly); the app layer
-- maintains integrity. Everything else uses real FKs.

CREATE TABLE IF NOT EXISTS company (
  id            SERIAL PRIMARY KEY,
  name          TEXT NOT NULL DEFAULT 'My Company',
  country       TEXT NOT NULL DEFAULT 'GB',
  timezone      TEXT NOT NULL DEFAULT 'Europe/London',
  date_format   TEXT NOT NULL DEFAULT 'YYYY-MM-DD',
  default_allowance     NUMERIC(5,1) NOT NULL DEFAULT 22,
  carry_over            NUMERIC(5,1) NOT NULL DEFAULT 0, -- max days carried over
  is_team_view_hidden   BOOLEAN NOT NULL DEFAULT FALSE,
  share_all_absences    BOOLEAN NOT NULL DEFAULT FALSE,  -- everyone sees everyone
  is_readonly           BOOLEAN NOT NULL DEFAULT FALSE,  -- block new requests
  company_wide_message  TEXT,
  integration_api_token TEXT,
  brand_color   TEXT NOT NULL DEFAULT '#14b8a6', -- primary brand colour (hex)
  accent_color  TEXT NOT NULL DEFAULT '#8b5cf6', -- secondary accent colour (hex)
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL,
  password_hash TEXT,                        -- null for OIDC-only accounts
  oidc_sub      TEXT UNIQUE,
  is_admin      BOOLEAN NOT NULL DEFAULT FALSE,
  auto_approve  BOOLEAN NOT NULL DEFAULT FALSE, -- this user's leave is auto-approved
  allowance     NUMERIC(5,1),                -- per-user override; null -> dept/company
  department_id INTEGER,                      -- soft ref -> departments.id
  start_date    DATE NOT NULL DEFAULT '2026-01-01',
  end_date      DATE,                         -- when set & past -> deactivated
  activated     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS departments (
  id            SERIAL PRIMARY KEY,
  name          TEXT NOT NULL,
  allowance     NUMERIC(5,1) NOT NULL DEFAULT 22,
  include_public_holidays BOOLEAN NOT NULL DEFAULT TRUE,
  is_accrued_allowance    BOOLEAN NOT NULL DEFAULT FALSE,
  boss_id       INTEGER,                      -- soft ref -> users.id (manager)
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
  auto_approve     BOOLEAN NOT NULL DEFAULT TRUE,   -- this type skips approval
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
  note          TEXT,                          -- requester comment
  approver_id   INTEGER REFERENCES users(id),
  decided_at    TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (date_end >= date_start)
);

-- Work schedule: one row per user; the row with user_id IS NULL is the
-- company-wide default. Each weekday: 1 whole day, 0 non-working,
-- 2 morning only, 3 afternoon only.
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

-- Additive migrations for existing installs (CREATE TABLE above is a no-op once
-- the table exists, so new columns are introduced here too).
ALTER TABLE company ADD COLUMN IF NOT EXISTS brand_color  TEXT NOT NULL DEFAULT '#14b8a6';
ALTER TABLE company ADD COLUMN IF NOT EXISTS accent_color TEXT NOT NULL DEFAULT '#8b5cf6';
