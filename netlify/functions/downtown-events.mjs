// Downtown events from the Shop Downtown Easton calendar (Easton Main Street Initiative).
// Their site publishes an iCal feed of upcoming events. This function reads it, keeps the
// title, date, time, categories and a link back to their event page (not their descriptions
// or photos), and serves it to the app as JSON at /api/downtown-events. Netlify's CDN keeps a
// copy for an hour, so their site is asked at most about once an hour, not once per visitor.

const FEED = 'https://www.shopdowntowneaston.com/events.ics';
const TZ = 'America/New_York';

// their categories -> the app's event filters
const CATS = {
  'arts & culture': 'art',
  'live music': 'music',
  'kids and family': 'family',
  'dining': 'food',
};

const unescapeText = s => s
  .replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1')
  .replace(/&amp;/g, '&').replace(/&#0?39;|&apos;|&#8217;/g, '’').replace(/&quot;|&#8220;|&#8221;/g, '"')
  .replace(/&#8211;|&#8212;/g, '–').replace(/\s+/g, ' ').trim();

// "Easton, now" as YYYY-MM-DD
function eastonYmd(d = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(d).map(x => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}
function eastonParts(d) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(d).map(x => [x.type, x.value]));
  return { ymd: `${p.year}-${p.month}-${p.day}`, hm: `${p.hour}:${p.minute}` };
}

// one DTSTART/DTEND line -> { ymd, hm } in Easton time (hm is null for all-day events)
function when(params, value) {
  const m = value.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})\d{0,2}(Z)?)?$/);
  if (!m) return null;
  const [, y, mo, d, h, mi, z] = m;
  if (!h || /VALUE=DATE(?!-)/.test(params)) return { ymd: `${y}-${mo}-${d}`, hm: null };
  if (z) return eastonParts(new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi)));
  return { ymd: `${y}-${mo}-${d}`, hm: `${h}:${mi}` }; // already local (TZID=America/New_York)
}

export function parse(ics) {
  const text = ics.replace(/\r\n/g, '\n').replace(/\n[ \t]/g, '');
  const out = [];
  for (const block of text.split('BEGIN:VEVENT').slice(1)) {
    const body = block.split('END:VEVENT')[0];
    const field = {};
    for (const line of body.split('\n')) {
      const i = line.indexOf(':'); if (i < 1) continue;
      const head = line.slice(0, i), value = line.slice(i + 1);
      const [name, ...params] = head.split(';');
      if (!(name in field)) field[name] = { params: params.join(';'), value };
    }
    if (!field.SUMMARY || !field.DTSTART) continue;
    const start = when(field.DTSTART.params, field.DTSTART.value.trim());
    if (!start) continue;
    const end = field.DTEND ? when(field.DTEND.params, field.DTEND.value.trim()) : null;
    const cats = [...new Set(unescapeText(field.CATEGORIES ? field.CATEGORIES.value : '').split(',')
      .map(c => CATS[c.trim().toLowerCase()]).filter(Boolean))];
    const uid = (field.UID ? field.UID.value : field.SUMMARY.value).trim();
    out.push({
      id: 'sde-' + uid.replace(/@.*/, '').replace(/[^a-z0-9]+/gi, '-').toLowerCase(),
      title: unescapeText(field.SUMMARY.value),
      date: start.ymd,
      start: start.hm,
      end: end && end.ymd === start.ymd && end.hm && end.hm !== start.hm ? end.hm : null,
      cats,
      url: field.URL ? field.URL.value.trim() : 'https://www.shopdowntowneaston.com/calendar/',
      source: 'shopdowntowneaston',
    });
  }
  return out;
}

export default async () => {
  try {
    const res = await fetch(FEED, { headers: { 'User-Agent': 'ConfluenceEaston/1.0 (+https://confluence-easton.netlify.app)' } });
    if (!res.ok) throw new Error('feed ' + res.status);
    const today = eastonYmd();
    const events = parse(await res.text())
      .filter(e => e.date >= today)
      .sort((a, b) => (a.date + (a.start || '')).localeCompare(b.date + (b.start || '')));
    return new Response(JSON.stringify({ updated: new Date().toISOString(), source: 'https://www.shopdowntowneaston.com/calendar/', events }), {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=0, must-revalidate',
        'Netlify-CDN-Cache-Control': 'public, durable, s-maxage=3600, stale-while-revalidate=86400',
      },
    });
  } catch (e) {
    // the app carries on with its own events if the feed is down
    return new Response(JSON.stringify({ error: 'feed unavailable', events: [] }), {
      status: 502,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }
};

export const config = { path: '/api/downtown-events' };
