import { Router } from 'express';
import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { config } from '../config.js';
import {
  findByEmail,
  findById,
  verifyPassword,
  toPublic,
  updateUser,
  upsertOidcUser,
} from '../users/repo.js';
import { requireAuth } from '../auth/middleware.js';
import { getCompany } from '../company/repo.js';
import { departmentsManagedBy } from '../departments/repo.js';
import type { User } from '../users/repo.js';
import { buildAuthUrl, handleCallback } from '../auth/oidc.js';
import { query } from '../db/pool.js';
import { notifyPasswordReset } from '../email/notify.js';

export const authRouter = Router();

// Public user plus the is_manager flag the client uses to gate the team
// dashboard nav. Admins implicitly manage every team.
async function publicWithRole(user: User) {
  const isManager = user.is_admin || (await departmentsManagedBy(user.id)).length > 0;
  return { ...toPublic(user), is_manager: isManager };
}

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

authRouter.post('/auth/login', async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }
  const user = await findByEmail(parsed.data.email);
  if (!user || !(await verifyPassword(user, parsed.data.password))) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }
  req.session.userId = user.id;
  res.json({ user: await publicWithRole(user) });
});

authRouter.post('/auth/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('holical.sid');
    res.json({ ok: true });
  });
});

authRouter.get('/me', requireAuth, async (req, res) => {
  res.json({ user: await publicWithRole(req.currentUser!) });
});

authRouter.get('/auth/config', (_req, res) => {
  res.json({ oidcEnabled: config.oidc.enabled });
});

authRouter.get('/branding', async (_req, res) => {
  const c = await getCompany();
  res.json({
    name: c.name,
    brand_color: c.brand_color,
    accent_color: c.accent_color,
  });
});

authRouter.post('/auth/forgot-password', async (req, res) => {
  const parsed = z.object({ email: z.string().email() }).safeParse(req.body);
  // Always respond 200 to avoid leaking which emails exist.
  if (parsed.success) {
    const user = await findByEmail(parsed.data.email);
    if (user && user.password_hash) {
      const token = randomBytes(24).toString('hex');
      await query(
        `INSERT INTO password_resets (token, user_id, expires_at)
         VALUES ($1,$2, now() + interval '1 hour')`,
        [token, user.id],
      );
      await notifyPasswordReset({ id: user.id, email: user.email }, token);
    }
  }
  res.json({ ok: true });
});

authRouter.post('/auth/reset-password', async (req, res) => {
  const parsed = z
    .object({ token: z.string().min(10), password: z.string().min(6) })
    .safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid request.' });
  const { rows } = await query<{ user_id: number }>(
    `SELECT user_id FROM password_resets WHERE token=$1 AND expires_at > now()`,
    [parsed.data.token],
  );
  if (!rows[0]) return res.status(400).json({ error: 'Invalid or expired token.' });
  const user = await findById(rows[0].user_id);
  if (!user) return res.status(400).json({ error: 'Invalid token.' });
  await updateUser(user.id, { password: parsed.data.password });
  await query('DELETE FROM password_resets WHERE user_id=$1', [user.id]);
  res.json({ ok: true });
});

authRouter.get('/auth/oidc/login', async (req, res) => {
  if (!config.oidc.enabled) {
    return res.status(404).json({ error: 'OIDC is not configured.' });
  }
  try {
    const hs = await buildAuthUrl();
    req.session.oidc = {
      state: hs.state,
      nonce: hs.nonce,
      codeVerifier: hs.codeVerifier,
    };
    res.redirect(hs.url);
  } catch (err) {
    console.error('OIDC login error', err);
    res.status(500).json({ error: 'Failed to start OIDC login.' });
  }
});

authRouter.get('/auth/oidc/callback', async (req, res) => {
  if (!config.oidc.enabled) {
    return res.status(404).json({ error: 'OIDC is not configured.' });
  }
  const hs = req.session.oidc;
  if (!hs) {
    return res.redirect('/login?error=oidc_state');
  }
  req.session.oidc = undefined;
  try {
    const claims = await handleCallback(
      req.query as Record<string, string>,
      hs,
    );
    const user = await upsertOidcUser(claims);
    if (!user) {
      return res.redirect('/login?error=oidc_no_account');
    }
    req.session.userId = user.id;
    res.redirect('/');
  } catch (err) {
    console.error('OIDC callback error', err);
    res.redirect('/login?error=oidc_failed');
  }
});
