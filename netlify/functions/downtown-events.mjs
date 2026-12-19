// Downtown events, read from the public calendars of:
//   - the Shop Downtown Easton calendar (Easton Main Street Initiative): an iCal feed
//   - the City of Easton (public meetings: City Council, boards and commissions): an iCal feed, filed as 'city'
//   - the Easton Public Market: The Events Calendar's public REST feed
//   - the Easton Farmers' Market: the same kind of feed
//   - Discover Lehigh Valley's Easton events, gathered by netlify/lib/dlv.mjs (listed last, so when the same
//     event is on a downtown calendar too, that one is kept)
// For each event it keeps the title, date, time, venue, cost, categories and a link back to
// the event's own page (not descriptions or photos), and serves them to the app as JSON at
// /api/downtown-events. Netlify's CDN keeps a copy for an hour, so each site is asked about
// once an hour, not once per visitor. If one calendar is down, the others still come through.

import { dlvStore, refreshDlv } from '../lib/dlv.mjs';

const TZ = 'America/New_York';
const UA = 'LittleAppleEaston/1.0 (+https://littleappleeaston.com)';

const SOURCES = [
  { id: 'shopdowntowneaston', name: 'Shop Downtown Easton', page: 'https://www.shopdowntowneaston.com/calendar/',
    kind: 'ics', url: 'https://www.shopdowntowneaston.com/events.ics' },
  { id: 'cityofeaston', name: 'City of Easton', page: 'https://www.easton-pa.com/calendar.aspx?view=month&CID=0',
    kind: 'ics', url: 'https://www.easton-pa.com/common/modules/iCalendar/iCalendar.aspx?catID=14&feed=calendar', days: 60,
    fix: e => {
      // the city's feed ends every meeting at 11:59 PM and often leaves the room out; most meet at City Hall
      if (e.end === '23:59') e.end = null;
      const w = String(e.where || '').replace(/^[\s-]+/, '').replace(/\s+-\s+/g, ', ').replace(/\s{2,}/g, ' ').trim();
      e.where = /\d/.test(w.replace(/\b(Easton )?PA \d{5}\b/i, '')) ? w.replace(/,? Easton PA 18042$/i, '').replace(/EASTON/g, 'Easton') : 'City Hall, 123 S. 3rd St.';
      if (/^123 S\.? 3rd/i.test(e.where)) e.where = 'City Hall, ' + e.where;
      e.title = e.title.replace(/\s+$/, '');
      e.cats = ['city']; e.free = true; e.civic = true;
      e.url = 'https://www.easton-pa.com/Calendar.aspx?EID=' + e.uid;
      return e;
    } },
  { id: 'eastonpublicmarket', name: 'Easton Public Market', page: 'https://eastonpublicmarket.com/calendar/',
    kind: 'tribe', url: 'https://eastonpublicmarket.com/wp-json/tribe/events/v1/events', place: 'market', cats: ['food'],
    // the market's opening-hours notices aren't events
    skip: /^(market closed|special market hours|limited market hours)\b/i },
  { id: 'eastonfarmersmarket', name: 'Easton Farmers’ Market', page: 'https://eastonfarmersmarket.com/events/',
    kind: 'tribe', url: 'https://eastonfarmersmarket.com/wp-json/tribe/events/v1/events', place: 'farmers-market', cats: ['food', 'family'] },
  { id: 'discoverlehighvalley', name: 'Discover Lehigh Valley', page: 'https://www.discoverlehighvalley.com/cities-towns/easton/events/',
    kind: 'dlv', days: 90 },
];

// their categories -> the app's event filters
const CATS = { 'arts & culture': 'art', 'theatre & dance': 'art', 'cinema & film': 'art', 'classes, workshops & lectures': 'art',
  'family-friendly': 'family', 'food & drink': 'food', 'farmers markets': 'food', 'live music': 'music', 'music': 'music', 'kids and family': 'family', 'family': 'family', 'dining': 'food', 'food': 'food' };
// and a few words in the title that say the same
const WORDS = [[/\b(trio|band|acoustic|jazz|concert|live music|dj)\b/i, 'music'], [/\b(story|kids|santa|family|bingo)\b/i, 'family'], [/\b(art|paint|gallery|craft|macrame)\b/i, 'art']];

const decode = s => String(s || '')
  .replace(/<[^>]*>/g, ' ')
  .replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1')
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&apos;/g, '’').replace(/&nbsp;/g, ' ')
  .replace(/'/g, '’').replace(/\s+/g, ' ').trim();

function eastonParts(d) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(d).map(x => [x.type, x.value]));
  return { ymd: `${p.year}-${p.month}-${p.day}`, hm: `${p.hour}:${p.minute}` };
}
const eastonYmd = () => eastonParts(new Date()).ymd;
const addDaysYmd = (ymd, n) => { const d = new Date(ymd + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

function catsFor(names, title, base = []) {
  const out = new Set(base);
  for (const n of names) if (CATS[n.trim().toLowerCase()]) out.add(CATS[n.trim().toLowerCase()]);
  for (const [re, c] of WORDS) if (re.test(title)) out.add(c);
  return [...out];
}
const slug = s => String(s).replace(/@.*/, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase();

/* ---------- iCal (Shop Downtown Easton) ---------- */
function icsWhen(params, value) {
  const m = value.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})\d{0,2}(Z)?)?$/);
  if (!m) return null;
  const [, y, mo, d, h, mi, z] = m;
  if (!h || /VALUE=DATE(?!-)/.test(params)) return { ymd: `${y}-${mo}-${d}`, hm: null };
  if (z) return eastonParts(new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi)));
  return { ymd: `${y}-${mo}-${d}`, hm: `${h}:${mi}` }; // already Easton time (TZID=America/New_York)
}
export function parseIcs(ics, src) {
  const text = ics.replace(/\r\n/g, '\n').replace(/\n[ \t]/g, '');
  const out = [];
  for (const block of text.split('BEGIN:VEVENT').slice(1)) {
    const field = {};
    for (const line of block.split('END:VEVENT')[0].split('\n')) {
      const i = line.indexOf(':'); if (i < 1) continue;
      const [name, ...params] = line.slice(0, i).split(';');
      if (!(name in field)) field[name] = { params: params.join(';'), value: line.slice(i + 1).trim() };
    }
    if (!field.SUMMARY || !field.DTSTART) continue;
    const start = icsWhen(field.DTSTART.params, field.DTSTART.value);
    if (!start) continue;
    const end = field.DTEND ? icsWhen(field.DTEND.params, field.DTEND.value) : null;
    const title = decode(field.SUMMARY.value);
    out.push({
      uid: field.UID ? field.UID.value : null,
      id: src.id + '-' + slug(field.UID ? field.UID.value : title + start.ymd),
      title, date: start.ymd, start: start.hm,
      end: end && end.ymd === start.ymd && end.hm && end.hm !== start.hm ? end.hm : null,
      where: field.LOCATION ? decode(field.LOCATION.value) : null,
      cats: catsFor(decode(field.CATEGORIES ? field.CATEGORIES.value : '').split(','), title),
      url: field.URL ? field.URL.value : src.page,
    });
  }
  return out;
}

/* ---------- The Events Calendar (both markets) ---------- */
export function parseTribe(json, src) {
  return (json.events || []).filter(e => !e.hide_from_listings && (!e.status || e.status === 'publish')).map(e => {
    const title = decode(e.title);
    const v = Array.isArray(e.venue) ? e.venue[0] : e.venue;
    const venue = v && (v.venue || v.address) ? decode(v.venue || v.address) : null;
    const [sd, st] = String(e.start_date).split(' '), [ed, et] = String(e.end_date).split(' ');
    const cost = decode(e.cost);
    return {
      id: src.id + '-' + e.id,
      title, date: sd,
      start: e.all_day ? null : (st || '').slice(0, 5) || null,
      end: e.all_day || ed !== sd ? null : (et || '').slice(0, 5) || null,
      where: venue,
      free: /^free$/i.test(cost) || undefined,
      price: cost && !/^free$/i.test(cost) ? cost : undefined,
      cats: catsFor((e.categories || []).map(c => decode(c.name)), title, src.cats),
      url: e.url || src.page,
    };
  });
}

async function get(url, as) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 8000);
  try {
    const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: as === 'json' ? 'application/json' : 'text/calendar' }, signal: ctl.signal });
    if (!res.ok) throw new Error(url + ' ' + res.status);
    return as === 'json' ? res.json() : res.text();
  } finally { clearTimeout(t); }
}

/* ---------- Discover Lehigh Valley (kept in Netlify Blobs by netlify/lib/dlv.mjs) ---------- */
async function loadDlv(src, store = dlvStore()) {
  const state = await store.get('state', { type: 'json' }).catch(() => null);
  // nothing yet, or the hourly job has stalled: catch up a little now
  const items = state && Date.now() - Date.parse(state.updated) < 3 * 36e5 ? state.events : (await refreshDlv({ budgetMs: 7000, store })).events;
  const list = [];
  for (const it of items) for (const date of it.dates) list.push({
    id: src.id + '-' + it.entry + '-' + date,
    title: it.title, date, start: it.start, end: it.end, where: it.where, addr: it.addr || undefined,
    cats: catsFor([it.cat || ''], it.title), url: it.url,
  });
  return list;
}

async function load(src, today, opts = {}) {
  let list;
  if (src.kind === 'dlv') list = await loadDlv(src, opts.dlvStore);
  else if (src.kind === 'ics') list = parseIcs(await get(src.url, 'text'), src).map(e => src.fix ? src.fix(e) : e).map(({ uid, ...e }) => e);
  else {
    list = [];
    let next = `${src.url}?per_page=50&start_date=${today}`;
    for (let page = 0; next && page < 3; page++) {
      const j = await get(next, 'json');
      list = list.concat(parseTribe(j, src));
      next = j.next_rest_url || null;
    }
  }
  return list
    .filter(e => e.date >= today && !(src.skip && src.skip.test(e.title)) && !(src.days && e.date > addDaysYmd(today, src.days)))
    .map(e => ({ ...e, source: src.id, sourceName: src.name, place: src.place && (!e.where || /market/i.test(e.where)) ? src.place : undefined }));
}

// "Center at thePublic Library" -> "Center at the Public Library", and stray spaces
const tidyTitle = t => String(t || '').replace(/\b(the|at|of|and|with)([A-Z])/g, '$1 $2').replace(/\s+/g, ' ').trim();
const STOP = new Set(['the', 'a', 'an', 'at', 'of', 'and', 'in', 'on', 'with', 'by', 'for', 'to', 'easton', 'state', 'theatre', 'theater', 'starring', 'featuring', 'presents', 'event', 'eve', 'new', 'years', 'year']);
const words = t => t.toLowerCase().replace(/’/g, "'").replace(/'s\b/g, '').replace(/&/g, ' and ').split(/[^a-z0-9]+/).filter(w => w && !STOP.has(w));
function sameShow(a, b) {
  const A = words(a), B = words(b); if (!A.length || !B.length) return false;
  const [short, long] = A.length <= B.length ? [A, new Set(B)] : [B, new Set(A)];
  return short.filter(w => long.has(w)).length / short.length >= 0.75;
}

export default async (req, context, opts = {}) => {
  const today = eastonYmd();
  const results = await Promise.allSettled(SOURCES.map(s => load(s, today, opts)));
  const seen = new Set(), events = [], byDay = new Map();
  results.forEach(r => {
    if (r.status !== 'fulfilled') return;
    for (const e of r.value) {
      e.title = tidyTitle(e.title);
      if (!e.title) continue; // a calendar entry with no name isn't worth showing
      const key = [e.title.toLowerCase().replace(/[^a-z0-9]+/g, ''), e.date, e.start].join('|');
      if (seen.has(key)) continue; // the same event on two calendars
      // the same show often has a slightly different name on each calendar ("Swan Lake" and "Swan Lake by the
      // United European Ballet Company at the State Theatre"), so on the same day and time, compare the words
      const day = byDay.get(e.date) || []; byDay.set(e.date, day);
      if (day.some(o => o.source !== e.source && (o.start || '') === (e.start || '') && sameShow(o.title, e.title))) continue;
      seen.add(key); events.push(e); day.push(e);
    }
  });
  events.sort((a, b) => (a.date + (a.start || '00:00')).localeCompare(b.date + (b.start || '00:00')));
  const sources = SOURCES.map((s, i) => ({ id: s.id, name: s.name, page: s.page, ok: results[i].status === 'fulfilled' }));
  const anyOk = sources.some(s => s.ok), allOk = sources.every(s => s.ok);
  return new Response(JSON.stringify({ updated: new Date().toISOString(), sources, events }), {
    status: anyOk ? 200 : 502,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=0, must-revalidate',
      // a calendar that missed this run is retried in 5 minutes, not an hour
      'Netlify-CDN-Cache-Control': !anyOk ? 'no-store' : allOk ? 'public, durable, s-maxage=3600, stale-while-revalidate=86400' : 'public, durable, s-maxage=300, stale-while-revalidate=3600',
    },
  });
};

export const config = { path: '/api/downtown-events' };
