// Discover Lehigh Valley's events, kept to the ones in Easton (18042).
// Their events page draws its list in the browser, so there's no feed to read. Instead this goes through
// the events in their public sitemap and reads each event page's schema.org Event data (the same data
// search engines read), plus the "Upcoming Dates" list a repeating event shows.
// Reading every page each time would be rude, so what it learns is kept in Netlify Blobs: a page outside
// Easton is looked at again once a week, an Easton one every six hours, a new one as soon as it appears.
// netlify/functions/dlv-refresh.mjs runs this every hour; downtown-events.mjs reads the result.
import { getStore } from '@netlify/blobs';

const BASE = 'https://www.discoverlehighvalley.com';
const SITEMAP = BASE + '/sitemaps-1-event-default-1-sitemap.xml';
const UA = 'LittleAppleEaston/1.0 (+https://littleappleeaston.com)';
const HOUR = 36e5, EASTON_EVERY = 6 * HOUR, OTHER_EVERY = 7 * 24 * HOUR;
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

export const dlvStore = () => getStore({ name: 'dlv-events', consistency: 'strong' });

const decode = s => String(s || '')
  .replace(/<[^>]*>/g, ' ')
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&apos;/g, '’').replace(/&nbsp;/g, ' ')
  .replace(/'/g, '’').replace(/\s+/g, ' ').trim();

async function get(url) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 8000);
  try {
    const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: ctl.signal });
    if (!res.ok) throw new Error(url + ' ' + res.status);
    return res.text();
  } finally { clearTimeout(t); }
}

// their times are Easton wall-clock times written with a "Z", so they're read as written
const split = iso => { const m = String(iso || '').match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/); return m ? { ymd: m[1], hm: m[2] } : null; };

// "Monday, December 7", "Monday, January 4" ... -> YYYY-MM-DD, counting the year on from the first date
function upcoming(html, firstYmd) {
  const box = (html.match(/class="[^"]*detail__dates[^"]*"[^>]*>([\s\S]*?)<\/ul>/) || [])[1];
  if (!box) return null;
  let year = +firstYmd.slice(0, 4), last = +firstYmd.slice(5, 7);
  const out = [];
  for (const li of box.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)) {
    const m = decode(li[1]).toLowerCase().match(/([a-z]+)\s+(\d{1,2})(?:,\s*(\d{4}))?/);
    const mo = m && MONTHS.indexOf(m[1]) + 1;
    if (!mo) continue;
    if (m[3]) year = +m[3]; else if (mo < last) year++;
    last = mo;
    out.push(`${year}-${String(mo).padStart(2, '0')}-${m[2].padStart(2, '0')}`);
  }
  return out.length ? out : null;
}

// one event page -> { easton, item }
export function readPage(html, url) {
  let ev = null;
  for (const b of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try { const j = JSON.parse(b[1]); ev = ev || (j['@graph'] || [j]).find(g => g && g['@type'] === 'Event'); } catch (e) {}
  }
  if (!ev) return { easton: false };
  const loc = ev.location || {}, a = loc.address || {};
  const venue = decode(loc.name), street = decode(a.streetAddress);
  const easton = !/various locations/i.test(venue) && (a.postalCode === '18042' || (!a.postalCode && /^easton$/i.test(String(a.addressLocality || '').trim())));
  if (!easton) return { easton: false };
  const s = split(ev.startDate), e = split(ev.endDate);
  if (!s) return { easton: true, item: null };
  let dates = upcoming(html, s.ymd);
  // a long run with no list of dates is an exhibit or a season, not something to put on a day
  if (!dates) {
    if (e && (Date.parse(e.ymd) - Date.parse(s.ymd)) / 864e5 > 3) return { easton: true, item: null };
    dates = [s.ymd];
  }
  const allDay = s.hm === '00:00' && (!e || e.hm === '23:59');
  // an all-day attraction open most days (a holiday light show, a museum's seasonal display) would sit on every
  // day of the list; it belongs with the place, not the calendar
  if (allDay && dates.length > 4) return { easton: true, item: null };
  return {
    easton: true,
    item: {
      entry: (html.match(/data-dms-entry-id="(\d+)"/) || [])[1] || url.replace(/\/$/, '').split('/').pop(),
      title: decode(ev.name),
      dates,
      start: allDay ? null : s.hm,
      end: allDay || !e || e.hm === '23:59' || e.ymd !== s.ymd || e.hm === s.hm ? null : e.hm,
      where: venue && !/^downtown/i.test(venue) && venue !== 'undefined' ? venue : street || 'Downtown Easton',
      addr: street || null,
      cat: decode((html.match(/data-dms-category-name="([^"]*)"/) || [])[1]),
      url: ev.url || url,
    },
  };
}

// look at as many pages as fit in the time given, oldest-looked-at first; returns the Easton events
export async function refreshDlv({ budgetMs = 20000, store = dlvStore(), now = Date.now() } = {}) {
  const deadline = now + budgetMs;
  const state = (await store.get('state', { type: 'json' }).catch(() => null)) || { pages: {} };
  const urls = [...(await get(SITEMAP)).matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1].trim()).filter(u => u.startsWith(BASE + '/events/'));
  const pages = {};
  for (const u of urls) pages[u] = state.pages[u] || { checked: 0 }; // pages gone from the sitemap are dropped
  const due = urls.filter(u => now - pages[u].checked > (pages[u].easton ? EASTON_EVERY : OTHER_EVERY))
    .sort((x, y) => pages[x].checked - pages[y].checked);
  let i = 0, looked = 0;
  const worker = async () => {
    while (i < due.length && Date.now() < deadline - 2500) {
      const u = due[i++];
      try { const r = readPage(await get(u), u); pages[u] = { checked: Date.now(), easton: r.easton, item: r.item || null }; looked++; }
      catch (e) { /* try again next time */ }
    }
  };
  await Promise.all([1, 2, 3, 4].map(worker));
  const events = Object.values(pages).filter(p => p.easton && p.item).map(p => p.item);
  await store.setJSON('state', { updated: new Date().toISOString(), pages, events });
  return { looked, waiting: due.length - looked, events };
}
