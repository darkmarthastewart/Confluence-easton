// Published listings, and the private review behind /admin/.
//   GET  /api/listings              public: everything published through /admin/ ({ places, artists, events, bites })
//   GET  /api/photo/<pending|live>/<id>  a listing's photo
//   GET  /api/bite-stats?id=&k=     public with the bite's private key: how often a Small Bite was used (for the business)
//   GET  /api/report?id=&k=         public with the report's private key: a paid spot's numbers (for the business)
//   GET  /api/admin/pending         private: submissions waiting for review, and what's published
//   POST /api/admin/publish         private: { id, kind: place|artist|event|bite, entry, photo?: dataURL } publishes it
//   POST /api/admin/reject          private: { id } throws a submission away
//   POST /api/admin/hours           private: { id, place, hours } puts hours someone sent onto that place
//   POST /api/admin/unpublish       private: { key } takes a published listing back down
//   POST /api/admin/polaroid        private: { id, kind, name, frame: PNG dataURL, win, cap } approves a branded Polaroid frame
//   POST /api/admin/polaroid-remove private: { id } takes a branded frame down
//   POST /api/admin/polaroid-ask    private: { id, kind, name, logo } remembers that a published listing asked for a frame
//   POST /api/admin/polaroid-skip   private: { id } clears that ask
//   POST /api/admin/report          private: { place, name, from, until, sp, spot } makes (or updates) a paid spot's report link
//   POST /api/admin/report-remove   private: { place } turns a report link off
//   POST /api/admin/geocode         private: { addr } the map spot for an address (US Census geocoder)
//   POST /api/admin/run-report      private: { place?, from, until } a report right now, for one business or (no place) the whole app
//   GET  /api/admin/tape            private: the notes Aerin taped up on /admin/ (just for her, never shown in the app)
//   POST /api/admin/tape            private: { text, tape: 1-11, sticker: ''|borg|apple } tapes up a note;  /api/admin/tape-remove { id } peels one off
//   POST /api/admin/merge           private: { kind: place|artist, keep, dup, entry } merges a double into the listing kept: the kept one
//                                   becomes entry, the double is hidden with movedTo (so links follow), and everything tagged with the double
//                                   (events, Small Bites, notes, offerings, owner accounts, Polaroid frames, reports) moves to the kept one
// Private calls need the password set as ADMIN_PASSWORD in Netlify (Site configuration > Environment variables).

import { getStore } from '@netlify/blobs';
import { geocode, cleanHours } from '../lib/listing-tools.mjs';

const json = (b, status = 200, extra = {}) => new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra } });
const KINDS = { place: 'places', artist: 'artists', event: 'events', bite: 'bites', note: 'notes', offer: 'offers' };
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

// A paid spot's report: what the app counted for one business over its spot, day by day.
// Every count comes from the same private counter as /stats/ (no one's identity is kept).
const DAY = /^\d{4}-\d{2}-\d{2}$/;
export const REPORT_ROWS = ['opens', 'takeover', 'calls', 'dir', 'web', 'plans', 'polaroids', 'bites', 'sponsor'];
export async function reportStats(rep, visits, now = new Date()) {
  const today = eastonDay(now);
  const end = rep.until && rep.until < today ? rep.until : today;
  let start = rep.from && rep.from <= end ? rep.from : eastonDay(new Date(now.getTime() - 29 * 864e5));
  const keys = [];
  for (let i = 0; i < 120; i++) { const d = eastonDay(new Date(Date.parse(end + 'T12:00:00Z') - i * 864e5)); if (d < start) break; keys.unshift(d); }
  const docs = await Promise.all(keys.map(d => visits.get('day/' + d, { type: 'json' }).catch(() => null)));
  const id = rep.place, sp = rep.sp || id;
  const daily = keys.map((day, i) => {
    const t = (docs[i] && docs[i].things) || {}, n = k => t[k] || 0;
    let bites = 0; for (const [k, v] of Object.entries(t)) if (k.startsWith('bite:' + id + '-')) bites += v;
    return { day, opens: n('place:' + id), takeover: n('to:' + id), calls: n('call:' + id), dir: n('dir:' + id), web: n('web:' + id), plans: n('stop:' + id), polaroids: n('polaroid:' + id), bites, sponsor: rep.sp ? n('sponsor:' + sp) : 0 };
  });
  const totals = {}; REPORT_ROWS.forEach(r => { totals[r] = daily.reduce((a, d) => a + d[r], 0); });
  return { place: id, name: rep.name, spot: rep.spot || '', from: keys[0] || start, until: rep.until || null, through: end, sponsor: !!rep.sp, totals, daily };
}

// The whole app over a date range: views and visitors by day, and what was opened or tapped the most.
export async function appStats(from, until, visits, now = new Date()) {
  const today = eastonDay(now), end = until < today ? until : today, keys = [];
  for (let i = 0; i < 400; i++) { const d = eastonDay(new Date(Date.parse(end + 'T12:00:00Z') - i * 864e5)); if (d < from) break; keys.unshift(d); }
  const docs = await Promise.all(keys.map(d => visits.get('day/' + d, { type: 'json' }).catch(() => null)));
  const things = {}, screens = {};
  const daily = keys.map((day, i) => {
    const d = docs[i] || {};
    for (const [t, n] of Object.entries(d.things || {})) things[t] = (things[t] || 0) + n;
    for (const [t, n] of Object.entries(d.screens || {})) screens[t] = (screens[t] || 0) + n;
    return { day, views: d.views || 0, visitors: d.visitors || 0 };
  });
  const top = kind => Object.entries(things).filter(([t]) => t.startsWith(kind + ':')).sort((a, b) => b[1] - a[1]).slice(0, 25).map(([t, n]) => ({ id: t.slice(kind.length + 1), n }));
  const total = f => daily.reduce((a, d) => a + d[f], 0);
  return { from: keys[0] || from, through: end, totals: { views: total('views'), visitors: total('visitors') }, daily, screens,
    top: Object.fromEntries(['place', 'event', 'polaroid', 'bite', 'scan', 'call', 'dir', 'web', 'stop', 'artist', 'postcard', 'area', 'to', 'sponsor'].map(k => [k, top(k)])) };
}

export default async (req, context, store = getStore({ name: 'listings', consistency: 'strong' }), visitsStore = getStore({ name: 'visits', consistency: 'strong' })) => {
  const path = new URL(req.url).pathname;

  // ---- public ----
  if (path === '/api/listings') {
    const live = await all(store, 'live/');
    const out = { places: [], artists: [], events: [], bites: [], notes: [], offers: [], polaroids: await all(store, 'polaroid/'), spots: (await store.get('spots', { type: 'json' })) || {} };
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

  if (path === '/api/report') {
    const q = new URL(req.url).searchParams, rid = q.get('id') || '', k = q.get('k') || '';
    if (!SAFE_ID.test(rid) || !/^[a-f0-9]{20}$/.test(k)) return json({ error: 'not found' }, 404);
    const rep = await store.get(`report/${rid}`, { type: 'json' });
    if (!rep || rep.track !== k) return json({ error: 'not found' }, 404);
    return json(await reportStats(rep, visitsStore));
  }

  // ---- private ----
  if (!path.startsWith('/api/admin/')) return json({ error: 'not found' }, 404);
  const ok = authed(req);
  if (ok === 'unset') return json({ error: 'Set ADMIN_PASSWORD in Netlify first.' }, 503);
  if (!ok) return json({ error: 'Wrong password.' }, 401);

  if (path === '/api/admin/pending' && req.method === 'GET') {
    const [pending, live, polaroids, asks, reports, spots] = await Promise.all([all(store, 'pending/'), all(store, 'live/'), all(store, 'polaroid/'), all(store, 'polaroid-ask/'), all(store, 'report/'), store.get('spots', { type: 'json' })]);
    pending.sort((a, b) => String(b.received).localeCompare(String(a.received)));
    return json({ pending, live, polaroids, asks, reports, spots: spots || {} });
  }
  if (path === '/api/admin/tape' && req.method === 'GET') return json({ notes: (await store.get('admin-tape', { type: 'json' })) || [] });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  let body; try { body = await req.json(); } catch { return json({ error: 'bad json' }, 400); }
  // tape notes on /admin/: a few words on a scrap of paper, for fun. Kept in one small list.
  if (path === '/api/admin/tape' || path === '/api/admin/tape-remove') {
    let notes = (await store.get('admin-tape', { type: 'json' })) || [];
    if (path === '/api/admin/tape') {
      const text = String(body.text || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 120);
      if (!text) return json({ error: 'Write something first.' }, 400);
      const tape = Math.min(11, Math.max(1, parseInt(body.tape, 10) || 7));
      const sticker = ['borg', 'apple'].includes(body.sticker) ? body.sticker : '';
      notes.unshift({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), text, tape, sticker, tilt: Math.round(Math.random() * 10 - 5), at: new Date().toISOString() });
      notes = notes.slice(0, 30);
    } else notes = notes.filter(n => n.id !== body.id);
    await store.setJSON('admin-tape', notes);
    return json({ ok: true, notes });
  }

  // weekly takeovers, Business of the week and Easton honors, set from /admin/. They sit on top of site/data/takeovers.json:
  // a week saved here replaces that week's takeovers there (an empty week means none), and an honor saved here replaces that honor.
  if (path === '/api/admin/spots') {
    const DAY = /^\d{4}-\d{2}-\d{2}$/, str = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
    const url = v => { const u = str(v, 400); return /^(https?:\/\/|\/)/.test(u) ? u : ''; };
    const img = v => { const u = str(v, 400); return /^\/(api\/photo\/live\/|img\/)/.test(u) ? u : ''; };
    const src = body.spots || {}, out = { weeks: {}, botw: {}, honors: {} };
    Object.entries(src.weeks || {}).slice(0, 80).forEach(([w, ids]) => { if (DAY.test(w) && Array.isArray(ids)) out.weeks[w] = ids.filter(i => SAFE_ID.test(i)).slice(0, 4); });
    Object.entries(src.botw || {}).slice(0, 80).forEach(([w, b]) => {
      if (!DAY.test(w)) return;
      if (!b || !SAFE_ID.test(b.place || '')) { out.botw[w] = null; return; }
      const posts = (Array.isArray(b.posts) ? b.posts : []).map(x => ({ img: img(x && x.img), caption: str(x && x.caption, 160), url: url(x && x.url) })).filter(x => x.img).slice(0, 3);
      out.botw[w] = { place: b.place, note: str(b.note, 300), instagram: str(b.instagram, 60).replace(/^@/, '').replace(/[^A-Za-z0-9_.]/g, ''), posts };
    });
    ['story', 'musician', 'employee'].forEach(k => {
      if (!(k in (src.honors || {}))) return;
      const h = src.honors[k];
      if (!h || !str(h.name, 140)) { out.honors[k] = null; return; }
      out.honors[k] = { name: str(h.name, 140), where: str(h.where, 160), tag: str(h.tag, 30), blurb: str(h.blurb, 1200), img: img(h.img), imgAlt: str(h.imgAlt, 200),
        url: url(h.url), urlText: str(h.urlText, 80), from: DAY.test(h.from || '') ? h.from : '', until: DAY.test(h.until || '') ? h.until : '' };
    });
    await store.setJSON('spots', out);
    return json({ ok: true, spots: out });
  }
  // a photo for a Business of the week post or an honor, kept like listing photos
  if (path === '/api/admin/spot-photo') {
    const m = String(body.photo || '').match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
    if (!m) return json({ error: 'That photo didn’t come through. Try a JPG or PNG.' }, 400);
    const buf = Buffer.from(m[2], 'base64'); if (buf.length > 4e6) return json({ error: 'That photo is too big.' }, 400);
    const id = 'spot-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    await store.set(`photos/live/${id}`, buf, { metadata: { type: m[1] } });
    return json({ ok: true, src: `/api/photo/live/${id}` });
  }

  const dropPics = (where, id) => Promise.all(['', '-2', '-3', '-logo'].map(x => store.delete(`photos/${where}/${id}${x}`)));
  if (path === '/api/admin/publish') {
    const { id, kind, entry, photo, logo, photos } = body || {};
    if (!SAFE_ID.test(id || '') || !KINDS[kind] || !entry || !SAFE_ID.test(entry.id || '')) return json({ error: 'missing id, kind or entry' }, 400);
    const put = async (src, key) => {
      const m = String(src).match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
      if (!m) throw new Error('bad photo');
      await store.set(`photos/live/${key}`, Buffer.from(m[2], 'base64'), { metadata: { type: m[1] } });
      return `/api/photo/live/${key}?v=${Date.now().toString(36)}`; // a new upload gets a new link, so phones don't keep the old one for a day
    };
    try {
      if (photo) entry.photo = await put(photo, entry.id);
      if (logo) entry.logo = await put(logo, `${entry.id}-logo`);
      const more = (Array.isArray(photos) ? photos : []).slice(0, 2);
      if (more.length) entry.photos = await Promise.all(more.map((x, i) => put(x, `${entry.id}-${i + 2}`)));
    } catch (e) { return json({ error: e.message }, 400); }
    // an edit from the admin editor (body.edit) keeps the listing's own dates: it doesn't mark a business verified by itself
    if (!body.edit) entry.listed = new Date().toISOString().slice(0, 10);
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
      cap: { x: cap.x, y: cap.y, w: cap.w, align: cap.align === 'right' ? 'right' : 'left', only: ['line', 'none'].includes(cap.only) ? cap.only : undefined, named: cap.named === true ? true : undefined } };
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
  if (path === '/api/admin/report') {
    const { place, name, from, until, sp, spot } = body || {};
    if (!SAFE_ID.test(place || '') || (from && !DAY.test(from)) || (until && !DAY.test(until)) || (sp && !/^[a-z0-9][a-z0-9@._-]{0,80}$/.test(sp))) return json({ error: 'missing business, or a date isn\'t YYYY-MM-DD' }, 400);
    const was = await store.get(`report/${place}`, { type: 'json' });
    const rec = { place, name: String(name || place).slice(0, 120), spot: String(spot || '').slice(0, 80), from: from || null, until: until || null, sp: sp || null,
      track: (was && was.track) || crypto.randomUUID().replace(/-/g, '').slice(0, 20), made: (was && was.made) || new Date().toISOString() };
    await store.setJSON(`report/${place}`, rec);
    return json({ ok: true, report: rec, link: `/report/?id=${place}&k=${rec.track}` });
  }
  if (path === '/api/admin/geocode') {
    const addr = String(body.addr || '').trim().slice(0, 200);
    if (!addr) return json({ error: 'Type an address first.' }, 400);
    const g = await geocode(addr);
    return g ? json(g) : json({ error: 'Couldn\'t find that address. Check it, or type the latitude and longitude.' }, 404);
  }
  if (path === '/api/admin/run-report') {
    const { place, from, until } = body || {};
    if ((place && !SAFE_ID.test(place)) || !DAY.test(from || '') || !DAY.test(until || '') || until < from) return json({ error: 'Pick a start and an end date, with the end after the start.' }, 400);
    if (place) return json({ report: await reportStats({ place, name: String(body.name || place).slice(0, 120), from, until }, visitsStore) });
    return json({ report: await appStats(from, until, visitsStore) });
  }
  if (path === '/api/admin/report-remove') {
    if (!SAFE_ID.test(body.place || '')) return json({ error: 'missing business' }, 400);
    await store.delete(`report/${body.place}`);
    return json({ ok: true });
  }
  // hours someone sent from a place page: set them on that place, keeping whatever else was already published for it
  if (path === '/api/admin/hours') {
    const hours = cleanHours(body.hours);
    if (!SAFE_ID.test(body.id || '') || !SAFE_ID.test(body.place || '') || !hours) return json({ error: 'missing id, place or hours' }, 400);
    const key = `live/place-${body.place}`, was = await store.get(key, { type: 'json' });
    const rec = was && was.entry ? { ...was, entry: { ...was.entry, hours } } : { kind: 'place', entry: { id: body.place, hours }, from: body.id };
    await store.setJSON(key, rec);
    await store.delete(`pending/${body.id}`);
    return json({ ok: true, key, hours });
  }
  if (path === '/api/admin/reject') {
    if (!SAFE_ID.test(body.id || '')) return json({ error: 'missing id' }, 400);
    await store.delete(`pending/${body.id}`); await dropPics('pending', body.id);
    return json({ ok: true });
  }
  if (path === '/api/admin/merge') {
    const { kind, keep, dup, entry } = body;
    if (!['place', 'artist'].includes(kind) || !SAFE_ID.test(keep || '') || !SAFE_ID.test(dup || '') || keep === dup || !entry || !entry.name) return json({ error: 'Pick two different listings.' }, 400);
    const was = (await store.get(`live/${kind}-${keep}`, { type: 'json' })) || {};
    const kept = { ...entry, id: keep, whole: true }; delete kept.hidden; delete kept.movedTo;
    await store.setJSON(`live/${kind}-${keep}`, { ...was, kind, entry: kept, from: was.from || 'merge', merged: [...new Set([...(was.merged || []), dup])] });
    await store.setJSON(`live/${kind}-${dup}`, { kind, entry: { id: dup, name: entry.name, hidden: true, whole: true, movedTo: keep }, from: 'merge', mergedAt: new Date().toISOString() });
    let moved = 0;
    if (kind === 'place') {
      // everything tagged with the double now belongs to the listing kept
      const live = await all(store, 'live/');
      for (const l of live) if (l.entry && l.entry.place === dup) { const { key, ...rec } = l; rec.entry = { ...rec.entry, place: keep }; await store.setJSON(key, rec); moved++; }
      const pol = await store.get(`polaroid/${dup}`, { type: 'json' });
      if (pol) { if (!(await store.get(`polaroid/${keep}`, { type: 'json' }))) await store.setJSON(`polaroid/${keep}`, { ...pol, id: keep, name: entry.name }); await store.delete(`polaroid/${dup}`); }
      const ask = await store.get(`polaroid-ask/${dup}`, { type: 'json' });
      if (ask) { await store.setJSON(`polaroid-ask/${keep}`, { ...ask, id: keep, name: entry.name }); await store.delete(`polaroid-ask/${dup}`); }
      const rep = await store.get(`report/${dup}`, { type: 'json' });
      if (rep) { if (!(await store.get(`report/${keep}`, { type: 'json' }))) await store.setJSON(`report/${keep}`, { ...rep, place: keep, name: entry.name }); await store.delete(`report/${dup}`); }
      try { const offers = getStore({ name: 'offers', consistency: 'strong' }); for (const b of (await offers.list({ prefix: 'sub/' })).blobs) { const o = await offers.get(b.key, { type: 'json' }); if (o && o.place === dup) { await offers.setJSON(b.key, { ...o, place: keep }); moved++; } } } catch (e) {}
    }
    // owner accounts on the double now look after the listing kept
    for (const b of (await store.list({ prefix: 'owner/' })).blobs) { const a = await store.get(b.key, { type: 'json' }); if (a && a.listing === dup && a.kind === kind) { await store.setJSON(b.key, { ...a, listing: keep, listingName: entry.name }); moved++; } }
    return json({ ok: true, moved });
  }
  if (path === '/api/admin/unpublish') {
    const key = String(body.key || '');
    if (!/^live\/(place|artist|event|bite|note)-[a-z0-9-]+$/.test(key)) return json({ error: 'bad key' }, 400);
    const l = await store.get(key, { type: 'json' });
    await store.delete(key);
    // a merged double's photos may be on the listing kept, so they stay
    if (l && l.entry && !l.entry.movedTo && !(l.merged && l.merged.length)) await dropPics('live', l.entry.id);
    return json({ ok: true });
  }
  return json({ error: 'not found' }, 404);
};

export const config = { path: ['/api/listings', '/api/photo/*', '/api/admin/*', '/api/bite-stats', '/api/report'] };
