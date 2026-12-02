// Published listings, and the private review behind /admin/.
//   GET  /api/listings              public: everything published through /admin/ ({ places, artists, events })
//   GET  /api/photo/<pending|live>/<id>  a listing's photo
//   GET  /api/admin/pending         private: submissions waiting for review, and what's published
//   POST /api/admin/publish         private: { id, kind: place|artist|event, entry, photo?: dataURL } publishes it
//   POST /api/admin/reject          private: { id } throws a submission away
//   POST /api/admin/unpublish       private: { key } takes a published listing back down
// Private calls need the password set as ADMIN_PASSWORD in Netlify (Site configuration > Environment variables).

import { getStore } from '@netlify/blobs';

const json = (b, status = 200, extra = {}) => new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra } });
const KINDS = { place: 'places', artist: 'artists', event: 'events' };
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

export default async (req, context, store = getStore({ name: 'listings', consistency: 'strong' })) => {
  const path = new URL(req.url).pathname;

  // ---- public ----
  if (path === '/api/listings') {
    const live = await all(store, 'live/');
    const out = { places: [], artists: [], events: [] };
    live.forEach(l => { if (KINDS[l.kind]) out[KINDS[l.kind]].push(l.entry); });
    return json(out, 200, { 'Cache-Control': 'public, max-age=0, must-revalidate' });
  }
  const pm = path.match(/^\/api\/photo\/(pending|live)\/([a-z0-9-]+)$/);
  if (pm) {
    const r = await store.getWithMetadata(`photos/${pm[1]}/${pm[2]}`, { type: 'arrayBuffer' });
    if (!r) return new Response('not found', { status: 404 });
    return new Response(r.data, { headers: { 'Content-Type': (r.metadata && r.metadata.type) || 'image/jpeg', 'Cache-Control': pm[1] === 'live' ? 'public, max-age=86400' : 'no-store' } });
  }

  // ---- private ----
  if (!path.startsWith('/api/admin/')) return json({ error: 'not found' }, 404);
  const ok = authed(req);
  if (ok === 'unset') return json({ error: 'Set ADMIN_PASSWORD in Netlify first.' }, 503);
  if (!ok) return json({ error: 'Wrong password.' }, 401);

  if (path === '/api/admin/pending' && req.method === 'GET') {
    const [pending, live] = await Promise.all([all(store, 'pending/'), all(store, 'live/')]);
    pending.sort((a, b) => String(b.received).localeCompare(String(a.received)));
    return json({ pending, live });
  }
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  let body; try { body = await req.json(); } catch { return json({ error: 'bad json' }, 400); }

  if (path === '/api/admin/publish') {
    const { id, kind, entry, photo } = body || {};
    if (!SAFE_ID.test(id || '') || !KINDS[kind] || !entry || !SAFE_ID.test(entry.id || '')) return json({ error: 'missing id, kind or entry' }, 400);
    if (photo) {
      const m = String(photo).match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
      if (!m) return json({ error: 'bad photo' }, 400);
      await store.set(`photos/live/${entry.id}`, Buffer.from(m[2], 'base64'), { metadata: { type: m[1] } });
      entry.photo = `/api/photo/live/${entry.id}`;
    }
    entry.listed = new Date().toISOString().slice(0, 10);
    await store.setJSON(`live/${kind}-${entry.id}`, { kind, entry, from: id });
    await store.delete(`pending/${id}`); await store.delete(`photos/pending/${id}`);
    return json({ ok: true, key: `live/${kind}-${entry.id}` });
  }
  if (path === '/api/admin/reject') {
    if (!SAFE_ID.test(body.id || '')) return json({ error: 'missing id' }, 400);
    await store.delete(`pending/${body.id}`); await store.delete(`photos/pending/${body.id}`);
    return json({ ok: true });
  }
  if (path === '/api/admin/unpublish') {
    const key = String(body.key || '');
    if (!/^live\/(place|artist|event)-[a-z0-9-]+$/.test(key)) return json({ error: 'bad key' }, 400);
    const l = await store.get(key, { type: 'json' });
    await store.delete(key);
    if (l && l.entry && l.entry.photo && l.entry.photo.startsWith('/api/photo/live/')) await store.delete('photos/live/' + l.entry.id);
    return json({ ok: true });
  }
  return json({ error: 'not found' }, 404);
};

export const config = { path: ['/api/listings', '/api/photo/*', '/api/admin/*'] };
