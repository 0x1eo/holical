import { Router } from 'express';
import { z } from 'zod';
import { requireAdmin } from '../auth/middleware.js';
import {
  countAdmins,
  createUser,
  deleteUser,
  findByEmail,
  findById,
  listUsers,
  searchUsers,
  toPublic,
  updateUser,
} from '../users/repo.js';
import { auditChanges, recordAudit } from '../audit/repo.js';
import { notifyNewUser } from '../email/notify.js';

export const usersRouter = Router();

// Mounted at /api/users — admin only.
usersRouter.use(requireAdmin);

usersRouter.get('/', async (_req, res) => {
  res.json({ users: await listUsers() });
});

usersRouter.get('/search', async (req, res) => {
  const q = String(req.query.q ?? '').trim();
  if (!q) return res.json({ users: [] });
  res.json({ users: await searchUsers(q) });
});

usersRouter.get('/:id', async (req, res) => {
  const u = await findById(Number(req.params.id));
  if (!u) return res.status(404).json({ error: 'User not found.' });
  res.json({ user: toPublic(u) });
});

const createSchema = z.object({
  email: z.string().email(),
  name: z.string().min(1),
  password: z.string().min(6).optional(),
  is_admin: z.boolean().optional(),
  auto_approve: z.boolean().optional(),
  allowance: z.number().min(0).max(366).nullable().optional(),
  department_id: z.number().int().positive().nullable().optional(),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

usersRouter.post('/', async (req, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid user payload.' });
  if (await findByEmail(parsed.data.email)) {
    return res.status(409).json({ error: 'A user with that email already exists.' });
  }
  const u = await createUser(parsed.data);
  await recordAudit({
    entityType: 'USER',
    entityId: u.id,
    attribute: 'created',
    newValue: u.email,
    byUserId: req.currentUser!.id,
  });
  await notifyNewUser({
    id: u.id,
    email: u.email,
    name: u.name,
    password: parsed.data.password,
  });
  res.status(201).json({ user: toPublic(u) });
});

const updateSchema = z.object({
  name: z.string().min(1).optional(),
  email: z.string().email().optional(),
  password: z.string().min(6).optional(),
  is_admin: z.boolean().optional(),
  auto_approve: z.boolean().optional(),
  allowance: z.number().min(0).max(366).nullable().optional(),
  department_id: z.number().int().positive().nullable().optional(),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  activated: z.boolean().optional(),
});

usersRouter.put('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid user payload.' });
  const before = await findById(id);
  if (!before) return res.status(404).json({ error: 'User not found.' });

  // Guard: don't strip admin/deactivate the last active admin.
  const losingAdmin =
    (parsed.data.is_admin === false || parsed.data.activated === false) &&
    before.is_admin &&
    before.activated;
  if (losingAdmin && (await countAdmins()) <= 1) {
    return res.status(409).json({ error: 'Cannot remove the last active admin.' });
  }

  const after = await updateUser(id, parsed.data);
  await auditChanges(
    'USER',
    id,
    before as any,
    after as any,
    ['name', 'email', 'is_admin', 'auto_approve', 'allowance', 'department_id', 'start_date', 'end_date', 'activated'],
    req.currentUser!.id,
  );
  res.json({ user: toPublic(after!) });
});

usersRouter.delete('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (id === req.currentUser!.id) {
    return res.status(409).json({ error: 'You cannot delete your own account.' });
  }
  const target = await findById(id);
  if (!target) return res.status(404).json({ error: 'User not found.' });
  if (target.is_admin && (await countAdmins()) <= 1) {
    return res.status(409).json({ error: 'Cannot delete the last active admin.' });
  }
  await deleteUser(id);
  res.json({ ok: true });
});
