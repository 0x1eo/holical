import { Router } from 'express';
import dayjs from 'dayjs';
import { z } from 'zod';
import { requireAuth } from '../auth/middleware.js';
import { LeaveValidationError } from '../leave/engine.js';
import {
  addComment,
  approveLeave,
  bookLeave,
  cancelLeave,
  deleteLeave,
  getBalance,
  getComments,
  getHolidays,
  getLeaveById,
  getLeaveTypes,
  getRequests,
  getUserLeaves,
  LeaveActionError,
  rejectLeave,
  revokeLeave,
} from '../leave/service.js';
import { canApprove } from '../departments/repo.js';
import { findById } from '../users/repo.js';
import {
  notifyLeaveRequested,
  notifyLeaveDecision,
} from '../email/notify.js';

export const leaveRouter = Router();

// Every route here requires auth; applied per-route so unknown /api paths still 404.
leaveRouter.get('/leave-types', requireAuth, async (_req, res) => {
  res.json({ leaveTypes: await getLeaveTypes() });
});

leaveRouter.get('/holidays', requireAuth, async (_req, res) => {
  res.json({ holidays: await getHolidays() });
});

leaveRouter.get('/leaves', requireAuth, async (req, res) => {
  res.json({ leaves: await getUserLeaves(req.currentUser!.id) });
});

leaveRouter.get('/balance', requireAuth, async (req, res) => {
  const year = Number(req.query.year) || dayjs().year();
  res.json({ balance: await getBalance(req.currentUser!.id, year) });
});

const bookSchema = z.object({
  leaveTypeId: z.number().int().positive(),
  start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  end: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  dayPartStart: z.number().int().min(1).max(3).optional(),
  dayPartEnd: z.number().int().min(1).max(3).optional(),
  note: z.string().max(500).optional(),
});

leaveRouter.post('/leaves', requireAuth, async (req, res) => {
  const parsed = bookSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid booking payload.' });
  try {
    const leave = await bookLeave({
      userId: req.currentUser!.id,
      leaveTypeId: parsed.data.leaveTypeId,
      start: parsed.data.start,
      end: parsed.data.end,
      dayPartStart: parsed.data.dayPartStart,
      dayPartEnd: parsed.data.dayPartEnd,
      note: parsed.data.note,
    });
    const balance = await getBalance(req.currentUser!.id, dayjs(leave.date_start).year());
    await notifyLeaveRequested(leave, {
      id: req.currentUser!.id,
      email: req.currentUser!.email,
      name: req.currentUser!.name,
    });
    res.status(201).json({ leave, balance });
  } catch (err) {
    if (err instanceof LeaveValidationError) {
      return res.status(err.status).json({ error: err.message });
    }
    throw err;
  }
});

leaveRouter.delete('/leaves/:id', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid id.' });
  const ok = await deleteLeave(req.currentUser!.id, id);
  if (!ok) return res.status(404).json({ error: 'Leave not found.' });
  res.json({ ok: true });
});

// --- Requests + workflow ---

leaveRouter.get('/requests', requireAuth, async (req, res) => {
  res.json(await getRequests(req.currentUser!));
});

type ActorFn = (id: number, actor: any) => Promise<any>;

function handleAction(fn: ActorFn, notifyDecision?: 'approved' | 'rejected' | 'canceled') {
  return async (req: any, res: any) => {
    const id = Number(req.params.id);
    try {
      const leave = await fn(id, req.currentUser);
      if (req.body?.comment) {
        await addComment(id, req.currentUser.id, String(req.body.comment));
      }
      // Email the requester about the decision (if it's not their own action).
      if (notifyDecision && leave && leave.user_id !== req.currentUser.id) {
        const requester = await findById(leave.user_id);
        if (requester) {
          const effective =
            notifyDecision === 'approved' && leave.status === 'canceled'
              ? 'canceled'
              : notifyDecision;
          await notifyLeaveDecision(
            leave,
            { id: requester.id, email: requester.email },
            effective,
            req.currentUser.name,
          );
        }
      }
      res.json({ leave });
    } catch (err) {
      if (err instanceof LeaveActionError) {
        return res.status(err.status).json({ error: err.message });
      }
      throw err;
    }
  };
}

leaveRouter.post('/leaves/:id/approve', requireAuth, handleAction((id, u) => approveLeave(id, u), 'approved'));
leaveRouter.post('/leaves/:id/reject', requireAuth, handleAction((id, u) => rejectLeave(id, u), 'rejected'));
leaveRouter.post('/leaves/:id/cancel', requireAuth, handleAction((id, u) => cancelLeave(id, u.id)));
leaveRouter.post('/leaves/:id/revoke', requireAuth, handleAction((id, u) => revokeLeave(id, u.id)));

// --- Comments ---

leaveRouter.get('/leaves/:id/comments', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const leave = await getLeaveById(id);
  if (!leave) return res.status(404).json({ error: 'Leave not found.' });
  const me = req.currentUser!;
  const allowed =
    me.is_admin || leave.user_id === me.id || (await canApprove(me.id, leave.user_id));
  if (!allowed) return res.status(403).json({ error: 'Forbidden.' });
  res.json({ comments: await getComments(id) });
});

leaveRouter.post('/leaves/:id/comments', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const comment = String(req.body?.comment ?? '').trim();
  if (!comment) return res.status(400).json({ error: 'Comment required.' });
  const leave = await getLeaveById(id);
  if (!leave) return res.status(404).json({ error: 'Leave not found.' });
  const me = req.currentUser!;
  const allowed =
    me.is_admin || leave.user_id === me.id || (await canApprove(me.id, leave.user_id));
  if (!allowed) return res.status(403).json({ error: 'Forbidden.' });
  await addComment(id, me.id, comment);
  res.status(201).json({ comments: await getComments(id) });
});
