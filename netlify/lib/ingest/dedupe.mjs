// Is this the same event as one we already have? The test netlify/functions/downtown-events.mjs uses between
// calendars (same day and start, titles that share 75% of their words), plus the same place.
// (A copy for the pilot; once the pipeline goes live, downtown-events.mjs can import it from here.)
export const tidyTitle = t => String(t || '').replace(/\b(the|at|of|and|with)([A-Z])/g, '$1 $2').replace(/\s+/g, ' ').trim();
const STOP = new Set(['the', 'a', 'an', 'at', 'of', 'and', 'in', 'on', 'with', 'by', 'for', 'to', 'easton', 'state', 'theatre', 'theater', 'starring', 'featuring', 'presents', 'event', 'eve', 'new', 'years', 'year', 'night', 'live']);
const words = t => String(t || '').toLowerCase().replace(/’/g, "'").replace(/'s\b/g, '').replace(/&/g, ' and ').split(/[^a-z0-9]+/).filter(w => w && !STOP.has(w));
export function sameShow(a, b) {
  const A = words(a), B = words(b); if (!A.length || !B.length) return false;
  const [short, long] = A.length <= B.length ? [A, new Set(B)] : [B, new Set(A)];
  return short.filter(w => long.has(w)).length / short.length >= 0.75;
}

const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const dowOf = ymd => DAYS[new Date(ymd + 'T12:00:00Z').getUTCDay()];
// the days an item happens on, as a test: one-off dates, or weekdays for a repeat or a special
const onDay = x => {
  const dates = x.dates && x.dates.length ? x.dates : x.date ? [x.date] : [];
  const wk = (x.repeat && x.repeat.weekdays) || x.weekdays || x.days || [];
  return { dates, wk };
};
const overlap = (a, b) => {
  const A = onDay(a), B = onDay(b);
  if (A.dates.some(d => B.dates.includes(d))) return true;
  if (A.wk.some(d => B.wk.includes(d))) return true;
  if (A.dates.some(d => B.wk.includes(dowOf(d))) || B.dates.some(d => A.wk.includes(dowOf(d)))) return true;
  return false;
};
const startOf = x => (x.repeat && x.repeat.start) || x.start || x.from || '';

// the first item in `pool` that looks like the same thing as `c` (same place, a shared day, close start, same name)
export function findDuplicate(c, pool) {
  const name = c.title || c.offer;
  return pool.find(o => {
    if (o === c || o.id === c.id) return false;
    if (c.place && o.place && c.place !== o.place) return false;
    if (!c.place && !o.place) return false;
    if (!overlap(c, o)) return false;
    const s1 = startOf(c), s2 = startOf(o);
    if (s1 && s2 && Math.abs(toMin(s1) - toMin(s2)) > 60) return false;
    return sameShow(name, o.title || o.offer);
  }) || null;
}
const toMin = hm => { const [h, m] = String(hm).split(':').map(Number); return h * 60 + (m || 0); };
