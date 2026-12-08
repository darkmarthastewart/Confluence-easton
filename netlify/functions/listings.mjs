// Published listings, and the private review behind /admin/.
//   GET  /api/listings              public: everything published through /admin/ ({ places, artists, events, bites })
//   GET  /api/photo/<pending|live>/<id>  a listing's photo
//   GET  /api/bite-stats?id=&k=     public with the bite's private key: how often a Small Bite was used (for the business)
//   GET  /api/admin/pending         private: submissions waiting for review, and what's published
//   POST /api/admin/publish         private: { id, kind: place|artist|event|bite, entry, photo?: dataURL } publishes it
//   POST /api/admin/reject          private: { id } throws a submission away
//   POST /api/admin/unpublish       private: { key } takes a published listing back down
//   POST /api/admin/polaroid        private: { id, kind, name, frame: PNG dataURL, win, cap } approves a branded Polaroid frame
//   POST /api/admin/polaroid-remove private: { id } takes a branded frame down
//   POST /api/admin/polaroid-ask    private: { id, kind, name, logo } remembers that a published listing asked for a frame
//   POST /api/admin/polaroid-skip   private: { id } clears that ask
// Private calls need the password set as ADMIN_PASSWORD in Netlify (Site configuration > Environment variables).

import { getStore } from '@netlify/blobs';

const json = (b, status = 200, extra = {}) => new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra } });
const KINDS = { place: 'places', artist: 'artists', event: 'events', bite: 'bites' };
const SAFE_ID = /^[a-z0-9][a-z0-9-]{0,120}$/;

function authed(req) {
  // ADMIN_PASSWORD, spelled in capitals or not
  const env = k => (globalThis.Netlify && Netlify.env.get(k)) || process.env[k];
  const want = env('ADMIN_PASSWORD') || env('admin_password') || env('Admin_Password');
  if (!want) return 'unset';
  const got = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (got.length !== want.length) return false;
  let diff = 0; for (let i = 0; i < want.length; i++) diff |= got.charCodeAt(i) ^ want.charCodeAt(i);
  return diff === 0;
}
async function all(store, prefix) {
  const { blobs } = await store.list({ prefix });
  return (await Promise.all(blobs.map(b => store.get(b.key, { type: 'json' }).then(v => v && { key: b.key, ...v })))).filter(Boolean);
}

const TZ = 'America/New_York';
const eastonDay = d => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
export async function biteStats(entry, visits, days = 90) {
  const keys = []; for (let i = days - 1; i >= 0; i--) keys.push(eastonDay(new Date(Date.now() - i * 864e5)));
  const docs = await Promise.all(keys.map(d => visits.get('day/' + d, { type: 'json' }).catch(() => null)));
  const n = (doc, t) => (doc && doc.things && doc.things[t]) || 0;
  const daily = keys.map((day, i) => ({ day, uses: n(docs[i], 'bite:' + entry.id), opens: n(docs[i], 'place:' + entry.place) }));
  const since = entry.listed || keys[0], live = daily.filter(d => d.day >= since);
  const sum = (arr, f) => arr.reduce((t, d) => t + d[f], 0);
  return { bite: { id: entry.id, place: entry.place, offer: entry.offer, details: entry.details, days: entry.days, from: entry.from, to: entry.to, start: entry.start, end: entry.end, listed: entry.listed },
    uses: { total: sum(live, 'uses'), last7: sum(live.slice(-7), 'uses'), today: live.length ? live[live.length - 1].uses : 0 },
    opens: { total: sum(live, 'opens'), last7: sum(live.slice(-7), 'opens') }, daily: live.slice(-30) };
}

export default async (req, context, store = getStore({ name: 'listings', consistency: 'strong' }), visitsStore = getStore({ name: 'visits', consistency: 'strong' })) => {
  const path = new URL(req.url).pathname;

  // ---- public ----
  if (path === '/api/listings') {
    const live = await all(store, 'live/');
    const out = { places: [], artists: [], events: [], bites: [], polaroids: await all(store, 'polaroid/') };
    live.forEach(l => { if (KINDS[l.kind]) out[KINDS[l.kind]].push(l.entry); });
    out.polaroids.forEach(f => delete f.key);
    return json(out, 200, { 'Cache-Control': 'public, max-age=0, must-revalidate' });
  }
  const pm = path.match(/^\/api\/photo\/(pending|live)\/([a-z0-9-]+)$/);
  if (pm) {
    const r = await store.getWithMetadata(`photos/${pm[1]}/${pm[2]}`, { type: 'arrayBuffer' });
    if (!r) return new Response('not found', { status: 404 });
    return new Response(r.data, { headers: { 'Content-Type': (r.metadata && r.metadata.type) || 'image/jpeg', 'Cache-Control': pm[1] === 'live' ? 'public, max-age=86400' : 'no-store' } });
  }

  // a business's own tracker: uses of its Small Bite, plus opens of its listing, from the app's private counter
  if (path === '/api/bite-stats') {
    const q = new URL(req.url).searchParams, bid = q.get('id') || '', k = q.get('k') || '';
    if (!SAFE_ID.test(bid) || !/^[a-f0-9]{20}$/.test(k)) return json({ error: 'not found' }, 404);
    const l = await store.get(`live/bite-${bid}`, { type: 'json' });
    if (!l || l.track !== k) return json({ error: 'not found' }, 404);
    return json(await biteStats(l.entry, visitsStore));
  }

  // ---- private ----
  if (!path.startsWith('/api/admin/')) return json({ error: 'not found' }, 404);
  const ok = authed(req);
  if (ok === 'unset') return json({ error: 'Set ADMIN_PASSWORD in Netlify first.' }, 503);
  if (!ok) return json({ error: 'Wrong password.' }, 401);

  if (path === '/api/admin/pending' && req.method === 'GET') {
    const [pending, live, polaroids, asks] = await Promise.all([all(store, 'pending/'), all(store, 'live/'), all(store, 'polaroid/'), all(store, 'polaroid-ask/')]);
    pending.sort((a, b) => String(b.received).localeCompare(String(a.received)));
    return json({ pending, live, polaroids, asks });
  }
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  let body; try { body = await req.json(); } catch { return json({ error: 'bad json' }, 400); }

  const dropPics = (where, id) => Promise.all(['', '-2', '-3', '-logo'].map(x => store.delete(`photos/${where}/${id}${x}`)));
  if (path === '/api/admin/publish') {
    const { id, kind, entry, photo, logo, photos } = body || {};
    if (!SAFE_ID.test(id || '') || !KINDS[kind] || !entry || !SAFE_ID.test(entry.id || '')) return json({ error: 'missing id, kind or entry' }, 400);
    const put = async (src, key) => {
      const m = String(src).match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
      if (!m) throw new Error('bad photo');
      await store.set(`photos/live/${key}`, Buffer.from(m[2], 'base64'), { metadata: { type: m[1] } });
      return `/api/photo/live/${key}`;
    };
    try {
      if (photo) entry.photo = await put(photo, entry.id);
      if (logo) entry.logo = await put(logo, `${entry.id}-logo`);
      const more = (Array.isArray(photos) ? photos : []).slice(0, 2);
      if (more.length) entry.photos = await Promise.all(more.map((x, i) => put(x, `${entry.id}-${i + 2}`)));
    } catch (e) { return json({ error: e.message }, 400); }
    entry.listed = new Date().toISOString().slice(0, 10);
    const rec = { kind, entry, from: id };
    // a Small Bite gets a private key for its tracker link (kept when the same bite is published again)
    if (kind === 'bite') { const was = await store.get(`live/bite-${entry.id}`, { type: 'json' }); rec.track = (was && was.track) || crypto.randomUUID().replace(/-/g, '').slice(0, 20); if (was && was.entry && was.entry.listed) entry.listed = was.entry.listed; }
    await store.setJSON(`live/${kind}-${entry.id}`, rec);
    await store.delete(`pending/${id}`); await dropPics('pending', id);
    return json({ ok: true, key: `live/${kind}-${entry.id}`, entry, tracker: rec.track ? `/bites/track/?id=${entry.id}&k=${rec.track}` : undefined });
  }
  // branded Polaroid frames: a frame PNG with the business's logo on it, plus where the photo and caption go
  const POL_KINDS = ['place', 'artist'];
  const nums = (a, n) => Array.isArray(a) && a.length === n && a.every(x => Number.isFinite(x) && x >= 0 && x < 5000);
  if (path === '/api/admin/polaroid') {
    const { id, kind, name, frame, win, cap, full } = body || {};
    if (!SAFE_ID.test(id || '') || !POL_KINDS.includes(kind) || !nums(win, 4) || !cap || !nums([cap.x, cap.y, cap.w], 3)) return json({ error: 'missing id, kind, window or caption' }, 400);
    const m = String(frame || '').match(/^data:image\/png;base64,([A-Za-z0-9+/=]+)$/);
    if (!m) return json({ error: 'the frame has to be a PNG' }, 400);
    await store.set(`photos/live/${id}-polaroid`, Buffer.from(m[1], 'base64'), { metadata: { type: 'image/png' } });
    const made = new Date().toISOString();
    const rec = { id, kind, name: String(name || '').slice(0, 120), src: `/api/photo/live/${id}-polaroid?v=${Date.parse(made)}`, win, made,
      cap: { x: cap.x, y: cap.y, w: cap.w, align: cap.align === 'right' ? 'right' : 'left', only: ['line', 'none'].includes(cap.only) ? cap.only : undefined } };
    if (full) rec.full = true;
    await store.setJSON(`polaroid/${id}`, rec);
    await store.delete(`polaroid-ask/${id}`);
    return json({ ok: true, polaroid: rec });
  }
  if (path === '/api/admin/polaroid-remove') {
    if (!SAFE_ID.test(body.id || '')) return json({ error: 'missing id' }, 400);
    await store.delete(`polaroid/${body.id}`); await store.delete(`photos/live/${body.id}-polaroid`);
    return json({ ok: true });
  }
  if (path === '/api/admin/polaroid-ask') {
    const { id, kind, name, logo } = body || {};
    if (!SAFE_ID.test(id || '') || !POL_KINDS.includes(kind)) return json({ error: 'missing id or kind' }, 400);
    await store.setJSON(`polaroid-ask/${id}`, { id, kind, name: String(name || '').slice(0, 120), logo: /^\/api\/photo\/live\/[a-z0-9-]+$/.test(logo || '') ? logo : null, asked: new Date().toISOString() });
    return json({ ok: true });
  }
  if (path === '/api/admin/polaroid-skip') {
    if (!SAFE_ID.test(body.id || '')) return json({ error: 'missing id' }, 400);
    await store.delete(`polaroid-ask/${body.id}`);
    return json({ ok: true });
  }
  if (path === '/api/admin/reject') {
    if (!SAFE_ID.test(body.id || '')) return json({ error: 'missing id' }, 400);
    await store.delete(`pending/${body.id}`); await dropPics('pending', body.id);
    return json({ ok: true });
  }
  if (path === '/api/admin/unpublish') {
    const key = String(body.key || '');
    if (!/^live\/(place|artist|event|bite)-[a-z0-9-]+$/.test(key)) return json({ error: 'bad key' }, 400);
    const l = await store.get(key, { type: 'json' });
    await store.delete(key);
    if (l && l.entry) await dropPics('live', l.entry.id);
    return json({ ok: true });
  }
  return json({ error: 'not found' }, 404);
};

export const config = { path: ['/api/listings', '/api/photo/*', '/api/admin/*', '/api/bite-stats'] };
