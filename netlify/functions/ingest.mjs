// The review inbox behind /admin/inbox/ (development pilot).
//   GET  /api/ingest/inbox          private: registry, candidates, spending, source status
//   GET  /api/ingest/image/<key>    private: an uploaded flyer, for its review card
//   POST /api/ingest/run-feeds      private: pull calendar events for registered businesses
//   POST /api/ingest/upload         private: { place, image: dataURL?, text?, sourceUrl?, attest: true } -> AI reading -> candidates
//   POST /api/ingest/decide         private: { id, action: approve | reject | reopen | merge, fields?, into? }
// Private calls need the admin password (ADMIN_PASSWORD), the same as /admin/.
// This function does nothing unless INGEST_ENABLED is set (or INGEST_STORE_DIR, the local pilot store),
// and Approve never publishes during the pilot: it saves the exact record the app would get, for review.
import crypto from 'node:crypto';
import { ingestStore, all } from '../lib/ingest/store.mjs';
import { seedRegistry, registry } from '../lib/ingest/registry.mjs';
import { runFeeds } from '../lib/ingest/feeds.mjs';
import { extract, spend } from '../lib/ingest/extract.mjs';
import { fromExtract, toLive, problems, hash, eastonYmd, lastDay, addDays, DAYS } from '../lib/ingest/records.mjs';
import { findDuplicate } from '../lib/ingest/dedupe.mjs';

const env = k => (globalThis.Netlify && Netlify.env.get(k)) || process.env[k];
const json = (b, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
const adminOK = req => { const want = env('ADMIN_PASSWORD') || ''; const got = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, ''); return !!want && got.length === want.length && crypto.timingSafeEqual(Buffer.from(got), Buffer.from(want)); };
const IMG = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/;
const MAX_IMAGE = 4.5e6;

// everything the app already shows, to check new candidates against
async function knownItems(origin) {
  const out = [];
  const get = p => fetch(new URL(p, origin), { signal: AbortSignal.timeout(8000) }).then(r => r.ok ? r.json() : null).catch(() => null);
  const [pub, feed, evs, bites] = await Promise.all([get('/api/listings'), get('/api/downtown-events'), get('/data/events.json'), get('/data/bites.json')]);
  const tag = (list, from) => (list || []).forEach(x => out.push({ ...x, _from: from }));
  tag(feed && feed.events, 'calendar'); tag(Array.isArray(evs) ? evs : [], 'app'); tag(bites && bites.bites, 'app');
  if (pub) { tag(pub.events, 'app'); tag(pub.bites, 'app'); }
  return out;
}
const asPool = c => ({ ...c, weekdays: c.weekdays, days: c.weekdays });

export default async (req, context) => {
  if (!env('INGEST_ENABLED') && !env('INGEST_STORE_DIR')) return json({ error: 'not switched on' }, 404);
  if (!adminOK(req)) return json({ error: 'password' }, 401);
  const url = new URL(req.url), path = url.pathname, origin = url.origin;
  const store = ingestStore();
  await seedRegistry(store);

  if (path === '/api/ingest/inbox' && req.method === 'GET') {
    const [reg, cands, s, cal] = await Promise.all([registry(store), all(store, 'candidate/'), spend(store), store.get('status/calendars', { type: 'json' })]);
    const today = eastonYmd();
    const list = cands.map(({ key, ...c }) => ({ ...c, problems: problems(c), live: toLive(c, today), ends: lastDay(toLive(c, today)) }))
      .sort((a, b) => (a.status === 'waiting' ? 0 : 1) - (b.status === 'waiting' ? 0 : 1) || String(b.created).localeCompare(String(a.created)));
    // decided cards older than 30 days drop off the page (they stay in the store)
    const fresh = list.filter(c => c.status === 'calendar' ? (c.dates.at(-1) || '') >= today : c.status === 'waiting' || !c.decided || c.decided >= addDays(today, -30));
    return json({ registry: reg, candidates: fresh, spend: { month: s.u.usd, today: s.today, calls: s.u.calls, caps: s.caps, model: s.u.model || null },
      sources: { calendars: cal }, publishing: false, local: !!store.local, today, endingSoon: list.filter(c => c.status === 'approved' && c.ends && c.ends <= addDays(today, 7)).map(c => c.id) });
  }

  const im = path.match(/^\/api\/ingest\/image\/(raw\/upload\/[a-f0-9]{16,64})$/);
  if (im && req.method === 'GET') {
    const raw = await store.get(im[1], { type: 'json' });
    const bin = raw && await store.get(`${im[1]}.img`, { type: 'arrayBuffer' });
    if (!bin) return json({ error: 'not found' }, 404);
    return new Response(bin, { headers: { 'Content-Type': raw.mediaType, 'Cache-Control': 'private, max-age=3600' } });
  }

  if (req.method !== 'POST') return json({ error: 'not found' }, 404);
  let body; try { body = await req.json(); } catch { return json({ error: 'bad request' }, 400); }

  if (path === '/api/ingest/run-feeds') {
    return json(await runFeeds(store, { origin }));
  }

  if (path === '/api/ingest/upload') {
    const reg = await registry(store);
    const biz = reg.find(r => r.place === body.place);
    if (!biz) return json({ error: 'Pick one of the pilot businesses' }, 400);
    if (body.attest !== true) return json({ error: 'Confirm you made this or have the business’s permission' }, 400);
    const text = String(body.text || '').slice(0, 4000) || null;
    let image = null, bytes = null;
    if (body.image) {
      const m = String(body.image).match(IMG); if (!m) return json({ error: 'Images must be JPEG, PNG or WebP' }, 400);
      bytes = Buffer.from(m[2], 'base64'); if (bytes.length > MAX_IMAGE) return json({ error: 'That image is too big; try a smaller one' }, 400);
      image = { mediaType: m[1], base64: m[2] };
    }
    if (!image && !text) return json({ error: 'Add an image or paste the post text' }, 400);
    const sourceUrl = /^https?:\/\//i.test(body.sourceUrl || '') ? String(body.sourceUrl).slice(0, 500) : null;
    const id = hash(bytes ? bytes : 'text|' + body.place + '|' + text).slice(0, 32);
    const rawKey = `raw/upload/${id}`;
    const seen = await store.get(rawKey, { type: 'json' });
    if (seen) return json({ ok: true, duplicateUpload: true, note: 'This exact image or text was already read', candidates: seen.candidates || [] });
    if (bytes) await store.set(`${rawKey}.img`, bytes);
    const raw = { id, place: biz.place, mediaType: image ? image.mediaType : null, text, sourceUrl, attested: { by: 'admin', at: new Date().toISOString(), statement: 'I made this or have the business’s permission to post it.' }, at: new Date().toISOString() };
    const r = await extract(store, { image, text, businessName: biz.name });
    if (!r.ok) {
      raw.error = r.error; await store.setJSON(rawKey, raw);
      if (r.needsHuman) { // keep it as a card so it isn't lost
        const c = { ...fromExtract([{ kind: 'event', title: null, confidence: 0, unsure: ['everything'] }], { place: biz.place, source: 'upload', sourceUrl, rawKey })[0], needsHuman: r.error };
        await store.setJSON(`candidate/${c.id}`, c); raw.candidates = [c.id]; await store.setJSON(rawKey, raw);
      }
      return json({ ok: false, error: r.error, capped: r.capped || null }, r.capped ? 429 : 502);
    }
    const known = await knownItems(origin);
    const waiting = (await all(store, 'candidate/')).filter(c => ['waiting', 'approved', 'calendar'].includes(c.status)).map(({ key, ...c }) => asPool(c));
    const cands = fromExtract(r.items, { place: biz.place, source: 'upload', sourceUrl, rawKey });
    for (const c of cands) {
      const d = findDuplicate(asPool(c), [...waiting, ...known]);
      if (d) c.dupOf = { id: d.id, title: d.title || d.offer, from: d._from || 'inbox' };
      c.aiNote = r.note;
      await store.setJSON(`candidate/${c.id}`, c); waiting.push(asPool(c));
    }
    raw.candidates = cands.map(c => c.id); raw.note = r.note; raw.usd = r.usd; raw.model = r.model;
    await store.setJSON(rawKey, raw);
    return json({ ok: true, note: r.note, usd: r.usd, candidates: cands.map(c => c.id) });
  }

  if (path === '/api/ingest/decide') {
    const c = /^c-[a-f0-9]{16}$/.test(body.id || '') && await store.get(`candidate/${body.id}`, { type: 'json' });
    if (!c) return json({ error: 'not found' }, 404);
    const f = body.fields || {};
    // reviewer edits: only the fields a card shows, checked the same way as the AI's
    const str = (v, n) => (v == null || v === '' ? null : String(v).replace(/\s+/g, ' ').trim().slice(0, n));
    if ('title' in f) c.title = str(f.title, 120);
    if ('offer' in f) c.offer = str(f.offer, 140);
    if ('details' in f) c.details = str(f.details, 160);
    if ('kind' in f && ['event', 'special'].includes(f.kind)) c.kind = f.kind;
    if ('dates' in f) c.dates = String(f.dates || '').split(/[\s,]+/).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
    if ('weekdays' in f) c.weekdays = (Array.isArray(f.weekdays) ? f.weekdays : []).filter(d => DAYS.includes(d));
    for (const k of ['start', 'end']) if (k in f) c[k] = /^([01]\d|2[0-3]):[0-5]\d$/.test(f[k] || '') ? f[k] : null;
    if ('until' in f) c.until = /^\d{4}-\d{2}-\d{2}$/.test(f.until || '') ? f.until : null;
    if ('price' in f) c.price = str(f.price, 40);
    if ('happyHour' in f) c.happyHour = !!f.happyHour;
    if ('place' in f) { const reg = await registry(store); if (reg.some(r => r.place === f.place)) c.place = f.place; }
    const now = new Date().toISOString();
    if (body.action === 'save') { /* edits only */ }
    else if (body.action === 'reject') Object.assign(c, { status: 'rejected', decided: now });
    else if (body.action === 'reopen') Object.assign(c, { status: 'waiting', decided: null, wouldPublish: null });
    else if (body.action === 'merge') Object.assign(c, { status: 'merged', decided: now, mergedInto: c.dupOf || null });
    else if (body.action === 'approve') {
      const p = problems(c); if (p.length) return json({ error: p.join('; ') }, 400);
      // pilot: nothing is published; keep the exact record the app would get (live/event-* or live/bite-*)
      Object.assign(c, { status: 'approved', decided: now, wouldPublish: toLive(c) });
    } else return json({ error: 'unknown action' }, 400);
    await store.setJSON(`candidate/${c.id}`, c);
    return json({ ok: true, candidate: { ...c, problems: problems(c), live: toLive(c) } });
  }

  return json({ error: 'not found' }, 404);
};

export const config = { path: ['/api/ingest/*'] };
