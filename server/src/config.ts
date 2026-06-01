import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function bool(v: string | undefined, dflt = false): boolean {
  if (v === undefined) return dflt;
  return ['1', 'true', 'yes', 'on'].includes(v.toLowerCase());
}

export const config = {
  env: process.env.NODE_ENV ?? 'development',
  isTest: process.env.NODE_ENV === 'test',
  port: Number(process.env.PORT ?? 3000),
  sessionSecret: process.env.SESSION_SECRET ?? 'dev-insecure-secret',
  databaseUrl:
    process.env.DATABASE_URL ??
    'postgres://holical:holical@localhost:5432/holical',
  // Resolve the built SPA directory relative to the server package root.
  // A getter so tests can override CLIENT_DIST at runtime.
  get clientDist() {
    return path.resolve(__dirname, '..', process.env.CLIENT_DIST ?? '../client/dist');
  },
  oidc: {
    issuer: process.env.OIDC_ISSUER ?? '',
    clientId: process.env.OIDC_CLIENT_ID ?? '',
    clientSecret: process.env.OIDC_CLIENT_SECRET ?? '',
    redirectUri:
      process.env.OIDC_REDIRECT_URI ??
      'http://localhost:3000/api/auth/oidc/callback',
    scopes: process.env.OIDC_SCOPES ?? 'openid profile email',
    autoProvision: bool(process.env.OIDC_AUTO_PROVISION, true),
    get enabled() {
      return Boolean(
        process.env.OIDC_ISSUER &&
          process.env.OIDC_CLIENT_ID &&
          process.env.OIDC_CLIENT_SECRET,
      );
    },
  },
  // Default annual allowance for newly provisioned users.
  defaultAllowance: 22,
  // Public base URL used in email links.
  baseUrl: process.env.BASE_URL ?? 'http://localhost:3000',
  // Secure cookies: explicit override, else on only when serving over HTTPS.
  get secureCookies() {
    if (process.env.SECURE_COOKIES !== undefined) {
      return bool(process.env.SECURE_COOKIES);
    }
    return (process.env.BASE_URL ?? '').startsWith('https');
  },
  smtp: {
    // If url/host unset, emails are logged to console + recorded only (no send).
    url: process.env.SMTP_URL ?? '',
    from: process.env.MAIL_FROM ?? 'HoliCal <no-reply@holical.local>',
    get enabled() {
      return Boolean(process.env.SMTP_URL);
    },
  },
};

export type AppConfig = typeof config;
