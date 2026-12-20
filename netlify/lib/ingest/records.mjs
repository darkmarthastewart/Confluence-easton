// Turns what came in (a calendar event, or what the AI read off a flyer or a caption) into a candidate
// for the review inbox, and an approved candidate into the exact record the app already reads:
//   event -> live/event-<id>  { id, title, place, date | dates | repeat, start, end, cats, free, price, url }
//   special -> live/bite-<id> { id, place, type: special | happy, offer, details, days, from, to, start, end }
// Every record keeps where it came from (source) and the original post or page (sourceUrl).
import crypto from 'node:crypto';

export const TZ = 'America/New_York';
export const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
export const eastonYmd = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
export const addDays = (ymd, n) => { const d = new Date(ymd + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const hash = s => crypto.createHash('sha256').update(s).digest('hex');
export const DEFAULT_RUN_DAYS = 90; // a weekly thing or a special with no end date stops showing after this, unless renewed

const YMD = /^\d{4}-\d{2}-\d{2}$/, HM = /^([01]\d|2[0-3]):[0-5]\d$/;
const slug = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'item';
const clean = (s, n = 160) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n) || null;
const hm = v => (HM.test(String(v || '')) ? String(v) : null);

// a candidate from a calendar event (already structured: no AI needed)
export function fromFeed(e, biz) {
  return {
    // already shown in the app by the calendar feed, so it is a reference card (status 'calendar'): the
    // duplicate check uses it, and there is nothing to approve
    id: 'c-' + hash('feed|' + e.id).slice(0, 16), kind: 'event', status: 'calendar',
    place: biz ? biz.place : e.place || null, title: clean(e.title, 120),
    dates: YMD.test(e.date) ? [e.date] : [], weekdays: [], start: hm(e.start), end: hm(e.end), until: null,
    free: e.free ?? null, price: clean(e.price, 40), cats: e.cats || [],
    url: e.url || null, source: e.source || 'calendar', sourceName: e.sourceName || null, sourceUrl: e.url || null,
    rawKey: null, confidence: 1, unsure: [], created: new Date().toISOString(),
  };
}

// candidates from one AI reading of a flyer, screenshot or caption
export function fromExtract(items, { place, source, sourceUrl, rawKey }) {
  return (items || []).map((x, i) => ({
    id: 'c-' + hash(`${rawKey}|${i}|${x.title || x.offer}`).slice(0, 16), kind: x.kind === 'special' ? 'special' : 'event', status: 'waiting',
    place, title: clean(x.title, 120), offer: clean(x.offer, 140), details: clean(x.details, 160),
    happyHour: !!x.happy_hour,
    dates: (x.dates || []).filter(d => YMD.test(d)).sort(), weekdays: (x.weekdays || []).filter(d => DAYS.includes(d)),
    start: hm(x.start), end: hm(x.end), until: YMD.test(x.until || '') ? x.until : null,
    free: x.free ?? null, price: clean(x.price, 40), cats: [],
    url: sourceUrl || null, source, sourceUrl: sourceUrl || null, rawKey,
    confidence: typeof x.confidence === 'number' ? Math.max(0, Math.min(1, x.confidence)) : 0.5, unsure: x.unsure || [],
    created: new Date().toISOString(),
  }));
}

// what the app would get on approval. Every record ends: a one-off after its last date; a weekly thing or a
// special at its own end date, or DEFAULT_RUN_DAYS from today.
export function toLive(c, today = eastonYmd()) {
  const id = slug(`${c.place || 'easton'}-${c.title || c.offer}`) + '-' + c.id.slice(-4);
  const runEnd = c.until || addDays(today, DEFAULT_RUN_DAYS);
  const credit = { source: c.source, sourceUrl: c.sourceUrl || undefined };
  if (c.kind === 'special') {
    return { kind: 'bite', entry: {
      id, place: c.place, type: c.happyHour ? 'happy' : 'special',
      offer: c.offer || c.title, details: c.details || undefined,
      days: c.weekdays.length ? c.weekdays : undefined, from: c.start || undefined, to: c.end || undefined,
      start: c.dates.length ? c.dates[0] : today, end: c.dates.length ? c.dates.at(-1) : runEnd, ...credit } };
  }
  const entry = { id, title: c.title, place: c.place || undefined, cats: c.cats.length ? c.cats : undefined,
    free: c.free ?? undefined, price: c.price || undefined, url: c.url || undefined, ...credit };
  if (c.weekdays.length) entry.repeat = { weekdays: c.weekdays, start: c.start || undefined, end: c.end || undefined, from: c.dates[0] || today, until: runEnd };
  else if (c.dates.length > 1) Object.assign(entry, { dates: c.dates, start: c.start || undefined, end: c.end || undefined });
  else Object.assign(entry, { date: c.dates[0], start: c.start || undefined, end: c.end || undefined });
  return { kind: 'event', entry };
}

// the day a record stops being useful (for the nightly expiry and the "ending soon" list)
export function lastDay(live) {
  const e = live.entry;
  if (live.kind === 'bite') return e.end || null;
  if (e.repeat) return e.repeat.until || null;
  if (e.dates) return e.dates.at(-1);
  return e.date || null;
}

// what a reviewer must fix before Approve: an event with no day, a special with no offer
export function problems(c) {
  const p = [];
  if (!c.place) p.push('Pick the business');
  if (c.kind === 'event' && !c.title) p.push('Needs a title');
  if (c.kind === 'event' && !c.dates.length && !c.weekdays.length) p.push('Needs a date or weekly days');
  if (c.kind === 'special' && !(c.offer || c.title)) p.push('Needs the offer');
  if (c.kind === 'special' && c.happyHour && !(c.start && c.end)) p.push('A happy hour needs its posted hours (PA rule)');
  return p;
}
