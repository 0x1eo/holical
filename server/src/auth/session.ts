import session from 'express-session';
import connectPgSimple from 'connect-pg-simple';
import { pool } from '../db/pool.js';
import { config } from '../config.js';

const PgStore = connectPgSimple(session);

export function sessionMiddleware() {
  return session({
    store: new PgStore({
      pool,
      tableName: 'session',
      createTableIfMissing: true,
    }),
    name: 'holical.sid',
    secret: config.sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: config.secureCookies,
      maxAge: 1000 * 60 * 60 * 24 * 7, // 7 days
    },
  });
}

// Augment session typing.
declare module 'express-session' {
  interface SessionData {
    userId?: number;
    // transient OIDC handshake state
    oidc?: { state: string; nonce: string; codeVerifier: string };
  }
}
