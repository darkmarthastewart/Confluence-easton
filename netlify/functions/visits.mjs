// A small, private visitor counter for the app.
//   POST /api/hit    the app reports one screen view: { p: "today", n: 1, k: "place", id: "terra-cafe" }
//   GET  /api/stats  totals for the stats page (/stats/)
// Nothing personal is kept: no cookies, no IP addresses, no device details. "Visitors" are counted by the app
// itself sending n: 1 on a phone's first view of the day (it remembers the date in that phone's own storage).
// Counts are kept per day in Netlify Blobs, read with strong consistency so each visit sees the last one's count.
// Two visits landing in the very same instant can, rarely, count as one,
// so treat the numbers as close, not exact.

import { getStore } from '@netlify/blobs';

const TZ = 'America/New_York';
const SCREENS = new Set(['today', 'events', 'map', 'directory', 'guides', 'welcome', 'join', 'takeovers', 'thanks', 'stats']);
const KINDS = new Set(['place', 'event', 'artist', 'guide', 'sponsor', 'out', 'postcard', 'polaroid', 'bite', 'stop', 'card', 'scan']);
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
  await store.setJSON(key, doc);
  return true;
}

export async function stats(store, days = 90) {
  const today = eastonDay();
  const keys = [];
  for (let i = 0; i < days; i++) keys.push('day/' + eastonDay(new Date(Date.now() - i * 864e5)));
  const docs = await Promise.all(keys.map(k => store.get(k, { type: 'json' }).catch(() => null)));
  const daily = keys.map((k, i) => ({ day: k.slice(4), views: docs[i]?.views || 0, visitors: docs[i]?.visitors || 0 })).reverse();
  const sum = (from, field) => daily.slice(-from).reduce((n, d) => n + d[field], 0);
  const screens = {}, things = {};
  docs.slice(0, 30).forEach(d => {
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
    },
    daily: daily.slice(-30),
    screens,
    top: { place: top('place'), event: top('event'), artist: top('artist'), guide: top('guide'), sponsor: top('sponsor'), out: top('out'), postcard: top('postcard'), polaroid: top('polaroid'), bite: top('bite'), stop: top('stop'), card: top('card'), scan: top('scan') },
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
    return json(await stats(store));
  } catch (e) {
    return json({ error: 'counter unavailable' }, 503);
  }
};

export const config = { path: ['/api/hit', '/api/stats'] };
