// Helpers for turning a Get Listed submission into a listing: hours written any which way into the app's format,
// an address into map coordinates (U.S. Census geocoder, free and keyless), and names into ids.

export const slug = s => String(s).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'listing';

const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const DAY_RE = /\b(mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:r(?:s(?:day)?)?)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)\b/g;
const dayIndex = w => DAYS.indexOf(w.slice(0, 3));

// "7am", "7:30 pm", "0900", "12pm", "noon", "midnight" -> minutes after midnight (null if unreadable)
function toMin(t, hint) {
  t = t.trim().toLowerCase().replace(/\./g, '');
  if (t === 'noon') return 720;
  if (t === 'midnight') return 1440;
  let m = t.match(/^(\d{1,2})(?::?(\d{2}))?\s*(am|pm|a|p)?$/);
  if (!m) return null;
  let h = +m[1], min = +(m[2] || 0); const ap = m[3];
  if (!m[2] && m[1].length >= 3) { h = Math.floor(+m[1] / 100); min = +m[1] % 100; }
  if (ap && ap[0] === 'p' && h < 12) h += 12;
  if (ap && ap[0] === 'a' && h === 12) h = 0;
  if (!ap && hint === 'pm' && h < 12) h += 12;
  return h * 60 + min;
}
const hm = v => `${String(Math.floor(v / 60) % 24).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`;

// one line's times: "7am to 7pm", "12pm-7pm", "0900-1800", "closed", "11-3, 5-10"
function times(text) {
  const t = text.toLowerCase();
  if (/closed|by appointment|appointment only/.test(t) && !/\d/.test(t)) return 'closed';
  const out = [];
  for (const part of t.split(/,|&| and /)) {
    const m = part.match(/(noon|midnight|\d{1,4}(?::\d{2})?\s*(?:a\.?m\.?|p\.?m\.?|a|p)?)\s*(?:-|–|—|to|until|till)\s*(noon|midnight|\d{1,4}(?::\d{2})?\s*(?:a\.?m\.?|p\.?m\.?|a|p)?)/);
    if (!m) continue;
    const endHasP = /p/.test(m[2]);
    let a = toMin(m[1]), b = toMin(m[2]);
    if (a == null || b == null) continue;
    // "11-9" or "7am-7": an end earlier than the start is in the evening
    if (b <= a && !/[ap]/.test(m[2])) b += 720;
    if (!/[ap]/.test(m[1]) && endHasP && a + 720 < b && a < 720 && a < 7 * 60) a += 720;
    out.push(`${hm(a)}-${hm(b === 1440 ? 1439 : b)}`);
  }
  return out.length ? out.join(',') : null;
}

// the whole hours text -> { mon: "07:00-19:00", ..., sun: "closed" }, with unknown days left out
export function parseHoursByDay(text) {
  const byDay = {};
  for (const raw of String(text).split(/\n|;|\|/)) {
    const line = raw.trim(); if (!line) continue;
    const low = line.toLowerCase();
    // the days this line is about
    let days = [];
    if (/\b(daily|every ?day|7 days|seven days)\b/.test(low)) days = [0, 1, 2, 3, 4, 5, 6];
    else if (/\bweekdays\b/.test(low)) days = [0, 1, 2, 3, 4];
    else if (/\bweekends?\b/.test(low)) days = [5, 6];
    const found = [...low.matchAll(DAY_RE)];
    if (found.length) {
      days = [];
      for (let i = 0; i < found.length; i++) {
        const a = dayIndex(found[i][1]);
        const between = low.slice(found[i].index + found[i][0].length, found[i + 1] ? found[i + 1].index : undefined);
        if (found[i + 1] && /^\s*(-|–|—|to|through|thru)\s*$/.test(between)) {
          const b = dayIndex(found[i + 1][1]);
          for (let k = a; ; k = (k + 1) % 7) { days.push(k); if (k === b) break; }
          i++;
        } else days.push(a);
      }
    }
    if (!days.length) continue;
    const rest = found.length ? low.slice(found[found.length - 1].index + found[found.length - 1][0].length) : low;
    const t = times(rest);
    if (t) days.forEach(k => { byDay[DAYS[k]] = t; });
    else if (/closed|special|event|appointment/.test(rest)) days.forEach(k => { byDay[DAYS[k]] = 'closed'; });
  }
  return byDay;
}

// the app's format: the most common hours as "default", the other days spelled out
export function compactHours(byDay) {
  const vals = DAYS.map(d => byDay[d]).filter(Boolean);
  if (!vals.length) return null;
  const count = {}; vals.forEach(v => { count[v] = (count[v] || 0) + 1; });
  const def = Object.keys(count).sort((a, b) => count[b] - count[a])[0];
  const out = { default: def };
  DAYS.forEach(d => { if (byDay[d] && byDay[d] !== def) out[d] = byDay[d]; });
  // days nobody mentioned are closed
  DAYS.forEach(d => { if (!byDay[d] && def !== "closed") out[d] = "closed"; });
  return out;
}
export const parseHours = text => compactHours(parseHoursByDay(text));

// "137 Northampton St Easton, PA 18042" -> { lat, lng, matched } using the free U.S. Census geocoder
export async function geocode(address) {
  try {
    const one = String(address).replace(/\s+/g, ' ').trim();
    const withTown = /easton/i.test(one) ? one : `${one}, Easton, PA 18042`;
    const u = new URL('https://geocoding.geo.census.gov/geocoder/locations/onelineaddress');
    u.searchParams.set('address', withTown); u.searchParams.set('benchmark', 'Public_AR_Current'); u.searchParams.set('format', 'json');
    const r = await fetch(u, { signal: AbortSignal.timeout(10000) });
    if (!r.ok) return null;
    const m = (await r.json()).result.addressMatches[0];
    return m ? { lat: +m.coordinates.y.toFixed(6), lng: +m.coordinates.x.toFixed(6), matched: m.matchedAddress } : null;
  } catch { return null; }
}

// hours sent day by day from the app's "Help with hours" form: { mon: "11:00-22:00", sun: "closed" }.
// Anything that isn't a day or a time range is dropped; null when nothing usable is left.
const RANGE = /^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$/;
export function cleanHours(v) {
  let o = v; if (typeof o === 'string') { try { o = JSON.parse(o); } catch { return null; } }
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  const out = {};
  for (const d of DAYS) { const s = String(o[d] ?? '').trim(); if (s === 'closed' || RANGE.test(s)) out[d] = s.replace(/-00:00$/, '-23:59'); }
  return Object.keys(out).length ? out : null;
}
