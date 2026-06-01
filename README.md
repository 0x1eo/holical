# HoliCal 🌅

**Time off, beautifully tracked.** A modern absence-management
app — a **Vue 3 SPA + Express/Postgres JSON API**, with session auth, OIDC
single sign-on (Authentik-compatible), an opinionated leave engine, and a warm
editorial design with a real dark mode.

> This is a ground-up v2. The original server-rendered Handlebars/Sequelize app
> has been removed; the codebase is now just `server/` (API) and `client/` (SPA).

## Feature parity

HoliCal reimplements the full legacy feature set (single-company install):

- **Auth** — local password + OIDC/Authentik SSO + password reset.
- **Leave** — booking with working-day costing, half-day parts, public-holiday
  & weekend rules, overlap protection, per-type frequency limits.
- **Approval workflow** — auto-approve (per user or per leave type) or route to
  the department boss/supervisors; approve / reject / cancel / revoke; comments.
- **Departments** — CRUD, manager, secondary supervisors, per-department
  allowance & public-holiday policy.
- **Users** — admin CRUD, roles, activation, allowance overrides, manual
  allowance adjustments, carry-over, onboarding emails.
- **Work schedules** — company default + per-user (whole / morning / afternoon /
  off per weekday) feeding the day-count engine.
- **Bank holidays** — CRUD + country presets (GB / US / PT).
- **Leave types** — CRUD with colour, allowance/auto-approve flags, limits.
- **Calendar & team view** — personal month calendar + team wallchart
  (respects team-view-hidden / share-all-absences).
- **iCal feeds** — private personal & team subscription links.
- **Reports** — allowance-by-time & leaves, JSON + CSV export.
- **Audit** — entity change log + outgoing-email log.
- **Email** — notifications for requests, decisions, onboarding & resets
  (SMTP, or logged in dev); every send recorded.
- **Integration API** — bearer-token JSON endpoints under `/integration/v1`.

Covered by **48 automated tests** (`server/test`). The suite seeds its own
demo accounts (`demo@holical.dev` admin, `alice@holical.dev` employee) as test
fixtures — the production seed ships **no demo data**.

---

## Architecture

```
client/                Vue 3 + Vite + TypeScript SPA (warm editorial UI, dark mode)
server/                Express + TypeScript JSON API, Postgres (pg), express-session
docker-compose.yml     Postgres 16 for local dev
docker-compose.prod.yml + Dockerfile   one-command production deploy
```

- **Auth** — local email/password (bcrypt) **or** OIDC SSO. Session stored in
  Postgres via `connect-pg-simple`; cookie `holical.sid` (httpOnly, sameSite).
- **`/api/me`** returns `401` when unauthenticated, the user when signed in.
- **SPA** is served at `/`; any non-`/api` GET falls back to `index.html` so
  client-side routes (`/calendar`, deep links, hard refresh) resolve.
- **Leave engine** counts working days (Mon–Fri minus public holidays) and
  enforces the booking rules below.

---

## Quick start

```bash
# 1. Postgres
docker compose up -d

# 2. API
cd server
cp .env.example .env          # tweak as needed
npm install
# Set ADMIN_EMAIL + ADMIN_PASSWORD in .env to bootstrap an admin, then:
npm run seed                  # apply schema + clean seed (company, leave types)
npm run dev                   # http://localhost:3000

# 3. SPA (separate terminal)
cd client
npm install
npm run dev                   # http://localhost:5173 (proxies /api -> :3000)
```

A fresh seed creates the company, the leave types and the default work schedule
— **no users**. Bootstrap the first admin by setting `ADMIN_EMAIL` +
`ADMIN_PASSWORD` before seeding, or configure OIDC and sign in via SSO.

---

## Deployment (Docker)

One command brings up Postgres + the app (which serves the API **and** the
built SPA on a single origin):

```bash
cp .env.prod.example .env       # set SESSION_SECRET, POSTGRES_PASSWORD, ADMIN_*, …
docker compose -f docker-compose.prod.yml up -d --build
# HoliCal on http://localhost:3000
```

The container applies the schema + seed on start (idempotent) and bootstraps the
`ADMIN_EMAIL`/`ADMIN_PASSWORD` admin. Put it behind a TLS-terminating reverse
proxy and set `BASE_URL=https://…` (which enables Secure cookies); for plain
HTTP set `SECURE_COOKIES=false`.

---

## Leave rules (the acceptance criteria)

| Behaviour | Rule |
|---|---|
| **Working-day cost** | A 14-calendar-day request `2026-01-05 → 2026-01-18` costs exactly **10 working days** (weekends excluded). Allowance 22 → 12. |
| **Weekend start** | A booking may not **start** on a Saturday/Sunday — rejected. |
| **Public holiday** | A booking may not **start** on a public holiday — rejected, **named** (e.g. *"…public holiday: May Day."*). Holidays inside a range simply don't count. |
| **Overlap** | A request overlapping any existing booking is rejected. |
| **Free half-day** | Costs **½ day**, max **one per calendar month**. Doesn't reduce the annual allowance. |
| **Birthday** | Costs **1 day**, max **one per year**. Doesn't reduce the annual allowance. |
| **Balance** | `remaining = allowance − Σ working_days` of allowance-deducting leaves in the year. |

Leave types, holidays and the demo user are defined in
[`server/src/db/seed.ts`](server/src/db/seed.ts); the rule engine in
[`server/src/leave/engine.ts`](server/src/leave/engine.ts).

---

## OIDC / Authentik SSO

OIDC is enabled automatically when `OIDC_ISSUER`, `OIDC_CLIENT_ID` and
`OIDC_CLIENT_SECRET` are set. The login screen then shows **Sign in with SSO**.

The implementation (`server/src/auth/oidc.ts`) uses `openid-client` with OIDC
**discovery + PKCE + nonce/state**, so it works with any compliant provider.

### Configure Authentik

1. In Authentik, create an **OAuth2/OpenID Provider**:
   - Client type: **Confidential**
   - Redirect URI: `http://localhost:3000/api/auth/oidc/callback`
   - Scopes: `openid`, `profile`, `email`
2. Create an **Application** bound to that provider and note its slug.
3. Set the server env:

   ```bash
   OIDC_ISSUER=https://authentik.example.com/application/o/<app-slug>/
   OIDC_CLIENT_ID=<client id>
   OIDC_CLIENT_SECRET=<client secret>
   OIDC_REDIRECT_URI=http://localhost:3000/api/auth/oidc/callback
   OIDC_SCOPES=openid profile email
   OIDC_AUTO_PROVISION=true   # create local users on first SSO login
   ```

On callback the user is matched by `oidc_sub`, then linked by email, then
auto-provisioned (if enabled) with the default 22-day allowance.

**Flow:** `GET /api/auth/oidc/login` → provider → `GET /api/auth/oidc/callback`
→ session established → redirect to `/`.

---

## Dark mode

A genuine dual theme (not an inversion): warm cream/espresso ink in light, deep
espresso with an amber glow in dark. The choice is applied **before paint**
(inline script in `index.html`) to avoid flashes, respects
`prefers-color-scheme`, and is persisted to `localStorage` via the header
toggle. See `client/src/composables/useTheme.ts` and `client/src/styles/main.css`.

---

## API reference

| Method | Path | Auth | Notes |
|---|---|---|---|
| `POST` | `/api/auth/login` | – | `{ email, password }` → sets session cookie |
| `POST` | `/api/auth/logout` | – | clears session |
| `GET`  | `/api/me` | ✓ | current user; **401** when unauthenticated |
| `GET`  | `/api/auth/config` | – | `{ oidcEnabled }` |
| `GET`  | `/api/auth/oidc/login` | – | begin SSO |
| `GET`  | `/api/auth/oidc/callback` | – | SSO callback |
| `GET`  | `/api/leave-types` | ✓ | |
| `GET`  | `/api/holidays` | ✓ | |
| `GET`  | `/api/leaves` | ✓ | current user's bookings |
| `GET`  | `/api/balance?year=YYYY` | ✓ | allowance / used / remaining |
| `POST` | `/api/leaves` | ✓ | `{ leaveTypeId, start, end, note? }` — **422** on rule violation |
| `DELETE` | `/api/leaves/:id` | ✓ | cancel a booking |

---

## Tests

The acceptance criteria are covered by an integration suite (Vitest + Supertest
against a real Postgres `holical_test` database).

```bash
cd server
docker exec holical_db psql -U holical -c "CREATE DATABASE holical_test"  # once
npm test
```

Covers: bad-password 401, session cookie, `/api/me` 401/200, the 14-day
working-day rule + balance, weekend/holiday/overlap rejection, free half-day
(½ day + once-a-month), birthday (once-a-year), and SPA serving + client-route
fallback.
