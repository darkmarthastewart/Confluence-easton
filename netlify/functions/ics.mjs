// "Add to calendar" for an event: a calendar file the phone opens in its calendar app (iPhone offers "Add to Calendar").
// /api/ics?t=title&s=YYYYMMDDTHHMM00&e=YYYYMMDDTHHMM00&l=where&d=details&id=key   (times are Easton time)
const STAMP = /^\d{8}T\d{6}$/;
const fold = line => { const out = []; let s = line; while (s.length > 74) { out.push(s.slice(0, 74)); s = ' ' + s.slice(74); } out.push(s); return out.join('\r\n'); };
const text = v => String(v || '').slice(0, 1000).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

export default async (req) => {
  const q = new URL(req.url).searchParams, s = q.get('s'), e = q.get('e') || s;
  if (!STAMP.test(s || '') || !STAMP.test(e || '')) return new Response('bad time', { status: 400 });
  const uid = (q.get('id') || s).replace(/[^\w@.-]/g, '').slice(0, 80) + '@littleappleeaston.com';
  const now = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const body = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Little Apple Easton//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VTIMEZONE', 'TZID:America/New_York',
    'BEGIN:DAYLIGHT', 'TZOFFSETFROM:-0500', 'TZOFFSETTO:-0400', 'TZNAME:EDT', 'DTSTART:19700308T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU', 'END:DAYLIGHT',
    'BEGIN:STANDARD', 'TZOFFSETFROM:-0400', 'TZOFFSETTO:-0500', 'TZNAME:EST', 'DTSTART:19701101T020000', 'RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU', 'END:STANDARD',
    'END:VTIMEZONE',
    'BEGIN:VEVENT', `UID:${uid}`, `DTSTAMP:${now}`,
    `DTSTART;TZID=America/New_York:${s}`, `DTEND;TZID=America/New_York:${e}`,
    `SUMMARY:${text(q.get('t') || 'Event in Easton')}`, `LOCATION:${text(q.get('l') || 'Easton, PA')}`, `DESCRIPTION:${text(q.get('d'))}`,
    'URL:https://littleappleeaston.com/#events',
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Coming up', 'TRIGGER:-PT1H', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ].map(fold).join('\r\n') + '\r\n';
  const name = (q.get('t') || 'event').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'event';
  return new Response(body, { headers: { 'content-type': 'text/calendar; charset=utf-8', 'content-disposition': `inline; filename="${name}.ics"`, 'cache-control': 'public, max-age=3600' } });
};

export const config = { path: '/api/ics' };
