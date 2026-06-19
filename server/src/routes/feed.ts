import { Router } from 'express';
import dayjs from 'dayjs';
import { getFeedByToken } from '../feeds/repo.js';
import {
  userLeavesForFeed,
  teamLeavesForFeedOwner,
  type TeamLeave,
} from '../team/service.js';
import { getDepartment } from '../departments/repo.js';
import { buildIcal } from '../feeds/ical.js';

export const feedRouter = Router();

feedRouter.get('/:token/ical.ics', async (req, res) => {
  const feed = await getFeedByToken(req.params.token);
  if (!feed) return res.status(404).type('text/plain').send('Feed not found');

  const year = dayjs().year();
  const start = `${year - 1}-01-01`;
  const end = `${year + 1}-12-31`;

  let leaves: TeamLeave[];
  let calName: string;
  if (feed.feed_type === 'teamview') {
    leaves = await teamLeavesForFeedOwner(feed.user_id, start, end, feed.department_id);
    if (feed.name) {
      calName = feed.name;
    } else if (feed.department_id != null) {
      const dept = await getDepartment(feed.department_id);
      calName = dept ? `HoliCal: ${dept.name}` : 'HoliCal: Team';
    } else {
      calName = 'HoliCal: Team';
    }
  } else {
    leaves = await userLeavesForFeed(feed.user_id, start, end);
    calName = feed.name ?? 'HoliCal: My time off';
  }

  const ics = buildIcal(
    calName,
    leaves.map((l) => ({
      uid: `holical-${l.id}@holical`,
      summary:
        feed.feed_type === 'teamview'
          ? `${l.user_name}: ${l.type_name}`
          : l.type_name,
      start: l.date_start,
      end: l.date_end,
    })),
  );

  res
    .type('text/calendar')
    .setHeader('Content-Disposition', 'inline; filename="holical.ics"');
  res.send(ics);
});
