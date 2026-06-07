import type { Request, Response, NextFunction } from 'express';
import { findById, type User } from '../users/repo.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      currentUser?: User;
    }
  }
}

export async function loadUser(
  req: Request,
  _res: Response,
  next: NextFunction,
) {
  if (req.session.userId) {
    const user = await findById(req.session.userId);
    if (user) req.currentUser = user;
    else req.session.userId = undefined;
  }
  next();
}

export function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  if (!req.currentUser) {
    return res.status(401).json({ error: 'Not authenticated.' });
  }
  next();
}

export function requireAdmin(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  if (!req.currentUser) {
    return res.status(401).json({ error: 'Not authenticated.' });
  }
  if (!req.currentUser.is_admin) {
    return res.status(403).json({ error: 'Admin privileges required.' });
  }
  next();
}
