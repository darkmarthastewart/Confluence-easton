// A small, private visitor counter for the app.
//   POST /api/hit    the app reports one screen view: { p: "today", n: 1, k: "place", id: "terra-cafe" }
//   GET  /api/stats  totals for the stats page (/stats/)
// Nothing personal is kept: no cookies, no IP addresses, no device details. "Visitors" are counted by the app
// itself sending n: 1 on a phone's first view of the day (it remembers the date in that phone's own storage).
// Counts are kept per day in Netlify Blobs, read with strong consistency so each visit sees the last one's count.
// Two visits landing in the very same instant can, rarely, count as one,
// so treat the numbers as close, not exact.

import { getStore } from '@netlify/blobs';
import { notify } from '../lib/notify.mjs';

const TZ = 'America/New_York';
const SCREENS = new Set(['today', 'events', 'map', 'directory', 'guides', 'welcome', 'join', 'takeovers', 'thanks', 'stats', 'bites', 'links']);
const KINDS = new Set(['xw', 'spot', 'place', 'event', 'artist', 'guide', 'sponsor', 'out', 'postcard', 'polaroid', 'bite', 'stop', 'card', 'scan', 'call', 'cal', 'safety', 'area', 'web', 'dir', 'to']);
const VISITOR_MARKS = [300, 500, 1000, 2500, 5000, 10000], HOUR_MARKS = [150, 400, 1000, 3000];
const SLUG = /^[a-z0-9][a-z0-9@._-]{0,80}$/i;

const eastonDay = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
const json = (body, status = 200, extra = {}) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra } });

export async function hit(store, body, day = eastonDay()) {
  const p = typeof body.p === 'string' && SCREENS.has(body.p) ? body.p : null;
  const k = typeof body.k === 'string' && KINDS.has(body.k) ? body.k : null;
  const id = k && typeof body.id === 'string' && SLUG.test(body.id) ? body.id.toLowerCase() : null;
  if (!p && !(k && id)) return false;
  const key = 'day/' + day;
  const doc = (await store.get(key, { type: 'json' })) || { views: 0, visitors: 0, screens: {}, things: {} };
  if (p) { doc.views++; doc.screens[p] = (doc.screens[p] || 0) + 1; }
  if (body.n === 1) doc.visitors++;
  if (k && id) { const t = k + ':' + id; doc.things[t] = (doc.things[t] || 0) + 1; }
  // heavy traffic: a push when the day's visitors or one hour's views pass a mark (each mark once a day).
  // Usual days run about 100 to 200 visitors, so these only fire when something's going on.
  let say = null;
  doc.alerted = doc.alerted || [];
  const v = VISITOR_MARKS.find(m => doc.visitors >= m && !doc.alerted.includes('v' + m));
  if (v) { doc.alerted.push(...VISITOR_MARKS.filter(m => m <= doc.visitors).map(m => 'v' + m)); say = [`${doc.visitors} visitors today`, `Little Apple is busy: over ${v} people have opened it today.`]; }
  if (p) {
    const hr = new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', hourCycle: 'h23' }).format(new Date());
    doc.hours = doc.hours || {}; doc.hours[hr] = (doc.hours[hr] || 0) + 1;
    const h = HOUR_MARKS.find(m => doc.hours[hr] >= m && !doc.alerted.includes(`h${hr}-${m}`));
    if (h && !say) { doc.alerted.push(...HOUR_MARKS.filter(m => m <= doc.hours[hr]).map(m => `h${hr}-${m}`)); say = ['Traffic spike', `${doc.hours[hr]} screen views in the last hour. Something's drawing people in.`]; }
  }
  await store.setJSON(key, doc);
  if (say) await notify({ title: say[0], message: say[1] + ' Tap for stats.', tags: ['fire'], click: 'https://littleappleeaston.com/stats/', priority: 4 });
  return true;
}

// range '7' (the default) is the last week; 'all' is every day since the counter went in ("since birth")
export async function stats(store, range = '7') {
  const today = eastonDay();
  const { blobs } = await store.list({ prefix: 'day/' });
  const first = blobs.map(b => b.key.slice(4)).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d) && d <= today).sort()[0] || today;
  const span = Math.min(1000, Math.max(1, Math.round((Date.parse(today) - Date.parse(first)) / 864e5) + 1));
  const days = Math.max(span, 30), keys = [];
  for (let i = 0; i < days; i++) keys.push('day/' + eastonDay(new Date(Date.now() - i * 864e5)));
  const docs = await Promise.all(keys.map(k => store.get(k, { type: 'json' }).catch(() => null)));
  const daily = keys.map((k, i) => ({ day: k.slice(4), views: docs[i]?.views || 0, visitors: docs[i]?.visitors || 0 })).reverse();
  const sum = (from, field) => daily.slice(-from).reduce((n, d) => n + d[field], 0);
  const n = range === 'all' ? span : 7, screens = {}, things = {};
  docs.slice(0, n).forEach(d => {
    if (!d) return;
    for (const [s, n] of Object.entries(d.screens || {})) screens[s] = (screens[s] || 0) + n;
    for (const [t, n] of Object.entries(d.things || {})) things[t] = (things[t] || 0) + n;
  });
  const top = kind => Object.entries(things).filter(([t]) => t.startsWith(kind + ':')).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([t, n]) => ({ id: t.slice(kind.length + 1), n }));
  return {
    today,
    totals: {
      today: daily[daily.length - 1],
      last7: { views: sum(7, 'views'), visitors: sum(7, 'visitors') },
      last30: { views: sum(30, 'views'), visitors: sum(30, 'visitors') },
      last90: { views: sum(90, 'views'), visitors: sum(90, 'visitors') },
      all: { views: sum(span, 'views'), visitors: sum(span, 'visitors') },
    },
    range: range === 'all' ? 'all' : '7', since: first,
    daily: daily.slice(-n),
    screens,
    top: { xw: top('xw'), spot: top('spot'), place: top('place'), event: top('event'), artist: top('artist'), guide: top('guide'), sponsor: top('sponsor'), out: top('out'), postcard: top('postcard'), polaroid: top('polaroid'), bite: top('bite'), stop: top('stop'), card: top('card'), scan: top('scan'), call: top('call'), cal: top('cal'), safety: top('safety'), area: top('area'), to: top('to') },
  };
}

export default async (req, context, store = getStore({ name: 'visits', consistency: 'strong' })) => {
  const path = new URL(req.url).pathname;
  try {
    if (path.endsWith('/hit')) {
      if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
      const text = await req.text();
      if (text.length > 500) return json({ error: 'too long' }, 413);
      let body; try { body = JSON.parse(text); } catch { return json({ error: 'bad json' }, 400); }
      await hit(store, body || {});
      return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
    }
    return json(await stats(store, new URL(req.url).searchParams.get('range') === 'all' ? 'all' : '7'));
  } catch (e) {
    return json({ error: 'counter unavailable' }, 503);
  }
};

export const config = { path: ['/api/hit', '/api/stats'] };
