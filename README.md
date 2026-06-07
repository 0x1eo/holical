# HoliCal

HoliCal is an absence-management application for a single company. It is built
as a Vue 3 single-page app talking to an Express/Postgres JSON API, with session
authentication, OIDC single sign-on (compatible with Authentik), a leave engine
that enforces the company's booking rules, and a light/dark theme.

> This is a ground-up v2. The original server-rendered Handlebars/Sequelize app
> has been removed; the codebase is now just `server/` (API) and `client/` (SPA).

## Features

HoliCal covers the full legacy feature set for a single-company install:

- **Auth**: local password, OIDC/Authentik SSO, and password reset.
- **Leave**: booking with working-day costing, half-day parts, public-holiday
  and weekend rules, overlap protection, and per-type frequency limits.
- **Approval workflow**: auto-approve (per user or per leave type) or route to
  the department manager and supervisors. Approve, reject, cancel, revoke, and
  comment.
- **Departments**: CRUD, manager, secondary supervisors, and per-department
  allowance and public-holiday policy.
- **Users**: admin CRUD, roles, activation, allowance overrides, manual
  allowance adjustments, carry-over, and onboarding emails.
- **Work schedules**: a company default plus per-user schedules (whole, morning,
  afternoon, or off per weekday) that feed the day-count engine.
- **Bank holidays**: CRUD plus country presets (GB, US, PT).
- **Leave types**: CRUD with colour, allowance and auto-approve flags, and limits.
- **Calendar and team view**: a personal month calendar plus a team wallchart
  (which respects the team-view-hidden and share-all-absences settings).
- **iCal feeds**: private personal and team subscription links.
- **Reports**: allowance-by-time and leaves, exportable as JSON or CSV.
- **Audit**: an entity change log and an outgoing-email log.
- **Email**: notifications for requests, decisions, onboarding, and resets (over
  SMTP, or logged in dev). Every send is recorded.
- **Integration API**: bearer-token JSON endpoints under `/integration/v1`.

There are 48 automated tests in `server/test`. The suite seeds its own demo
accounts (`demo@holical.dev` admin, `alice@holical.dev` employee) as fixtures;
the production seed ships no demo data.

---

## Architecture

```
client/                Vue 3 + Vite + TypeScript SPA (light/dark theme)
server/                Express + TypeScript JSON API, Postgres (pg), express-session
docker-compose.yml     Postgres 16 for local dev
docker-compose.prod.yml + Dockerfile   one-command production deploy
```

- **Auth**: local email/password (bcrypt) or OIDC SSO. The session is stored in
  Postgres via `connect-pg-simple`, in a cookie named `holical.sid` (httpOnly,
  sameSite).
- **`/api/me`** returns `401` when unauthenticated and the user when signed in.
- The **SPA** is served at `/`. Any non-`/api` GET falls back to `index.html` so
  client-side routes (`/calendar`, deep links, hard refresh) resolve.
- The **leave engine** counts working days (Mon-Fri minus public holidays) and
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

A fresh seed creates the company, the leave types, and the default work schedule,
but no users. Bootstrap the first admin by setting `ADMIN_EMAIL` and
`ADMIN_PASSWORD` before seeding, or configure OIDC and sign in via SSO.

---

## Deployment (Docker)

One command brings up Postgres and the app, which serves the API and the built
SPA on a single origin:

```bash
cp .env.prod.example .env       # set SESSION_SECRET, POSTGRES_PASSWORD, ADMIN_*, …
docker compose -f docker-compose.prod.yml up -d --build
# HoliCal on http://localhost:3000
```

The container applies the schema and seed on start (idempotent) and bootstraps
the `ADMIN_EMAIL`/`ADMIN_PASSWORD` admin. Put it behind a TLS-terminating reverse
proxy and set `BASE_URL=https://…` (which enables Secure cookies); for plain HTTP
set `SECURE_COOKIES=false`.

---

## Leave rules (the acceptance criteria)

| Behaviour | Rule |
|---|---|
| **Working-day cost** | A 14-calendar-day request `2026-01-05` to `2026-01-18` costs exactly **10 working days** (weekends excluded). Allowance 22 becomes 12. |
| **Weekend start** | A booking may not **start** on a Saturday or Sunday; it is rejected. |
| **Public holiday** | A booking may not **start** on a public holiday; it is rejected and **named** (for example *"…public holiday: May Day."*). Holidays inside a range simply don't count. |
| **Overlap** | A request that overlaps any existing booking is rejected. |
| **Free half-day** | Costs **½ day**, at most **one per calendar month**. Doesn't reduce the annual allowance. |
| **Birthday** | Costs **1 day**, at most **one per year**. Doesn't reduce the annual allowance. |
| **Balance** | `remaining = allowance − Σ working_days` of allowance-deducting leaves in the year. |

Leave types, holidays, and the demo user are defined in
[`server/src/db/seed.ts`](server/src/db/seed.ts); the rule engine lives in
[`server/src/leave/engine.ts`](server/src/leave/engine.ts).

---

## OIDC / Authentik SSO

OIDC is enabled automatically when `OIDC_ISSUER`, `OIDC_CLIENT_ID`, and
`OIDC_CLIENT_SECRET` are set. The login screen then shows **Sign in with SSO**.

The implementation (`server/src/auth/oidc.ts`) uses `openid-client` with OIDC
discovery, PKCE, and nonce/state, so it works with any compliant provider.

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

On callback the user is matched by `oidc_sub`, then by email, then
auto-provisioned (if enabled) with the default 22-day allowance.

**Flow:** `GET /api/auth/oidc/login` → provider → `GET /api/auth/oidc/callback`
→ session established → redirect to `/`.

---

## Theme & branding

HoliCal ships a light and a dark theme on a neutral slate surface, with a calm,
enterprise-leaning visual language (crisp panels, hairline borders, restrained
type). The choice is applied before paint (an inline script in `index.html`) to
avoid flashes, respects `prefers-color-scheme`, and is persisted to
`localStorage` via the header toggle. See `client/src/composables/useTheme.ts`
and `client/src/styles/main.css`.

The **brand** and **accent** colours are runtime-configurable per deployment, so
the same generic codebase can wear any company's identity. An admin sets a single
hex for each in **Admin → Settings**; `client/src/lib/palette.ts` derives a full
50→950 ramp from each anchor and writes them to `:root` as CSS custom properties,
recolouring the entire UI with no rebuild. The shipped defaults are a brand-neutral
professional blue (`#2552a0`) and a calm cyan (`#0e7490`) — both chosen to meet
WCAG AA contrast — and mirror the `company` table defaults so the first paint is
already correct. `GET /api/branding` exposes the company name and colours
(non-sensitive) for the login screen and pre-auth paint.

---

## API reference

| Method | Path | Auth | Notes |
|---|---|---|---|
| `POST` | `/api/auth/login` | – | `{ email, password }` sets the session cookie |
| `POST` | `/api/auth/logout` | – | clears the session |
| `GET`  | `/api/me` | ✓ | current user; **401** when unauthenticated |
| `GET`  | `/api/auth/config` | – | `{ oidcEnabled }` |
| `GET`  | `/api/auth/oidc/login` | – | begin SSO |
| `GET`  | `/api/auth/oidc/callback` | – | SSO callback |
| `GET`  | `/api/leave-types` | ✓ | |
| `GET`  | `/api/holidays` | ✓ | |
| `GET`  | `/api/leaves` | ✓ | current user's bookings |
| `GET`  | `/api/balance?year=YYYY` | ✓ | allowance / used / remaining |
| `POST` | `/api/leaves` | ✓ | `{ leaveTypeId, start, end, note? }`, **422** on rule violation |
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

The suite covers: bad-password 401, the session cookie, `/api/me` 401/200, the
14-day working-day rule and balance, weekend/holiday/overlap rejection, the free
half-day (½ day, once a month), the birthday (once a year), and SPA serving plus
the client-route fallback.
