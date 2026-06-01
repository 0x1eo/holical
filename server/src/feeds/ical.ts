import dayjs from 'dayjs';

export interface IcalEvent {
  uid: string;
  summary: string;
  start: string; // YYYY-MM-DD
  end: string; // YYYY-MM-DD (inclusive)
}

function fold(line: string): string {
  // RFC5545 line folding at 75 octets (approx by chars).
  if (line.length <= 75) return line;
  const parts: string[] = [];
  let s = line;
  while (s.length > 75) {
    parts.push(s.slice(0, 75));
    s = ' ' + s.slice(75);
  }
  parts.push(s);
  return parts.join('\r\n');
}

function esc(text: string): string {
  return text.replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');
}

export function buildIcal(calName: string, events: IcalEvent[]): string {
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//HoliCal//EN',
    'CALSCALE:GREGORIAN',
    `X-WR-CALNAME:${esc(calName)}`,
  ];
  for (const e of events) {
    const dtStart = dayjs(e.start).format('YYYYMMDD');
    // DTEND is exclusive for all-day events -> add one day to the inclusive end.
    const dtEnd = dayjs(e.end).add(1, 'day').format('YYYYMMDD');
    lines.push(
      'BEGIN:VEVENT',
      `UID:${e.uid}`,
      `SUMMARY:${esc(e.summary)}`,
      `DTSTART;VALUE=DATE:${dtStart}`,
      `DTEND;VALUE=DATE:${dtEnd}`,
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}
