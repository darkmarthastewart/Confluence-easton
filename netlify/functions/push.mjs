// Easton alerts: notifications on people's phones, sent by the owner from /admin/.
// People turn them on from the Today screen; their phone gives us a push address, kept in the "push" store.
// Nothing about the person is kept: no name, no email, only the address their phone made and their language.
//   GET  /api/push/key            public: the site's public key, which a phone needs to sign up
//   POST /api/push/subscribe      public: { sub, lang } (sub is the phone's PushSubscription)
//   POST /api/push/unsubscribe    public: { endpoint }
//   GET  /api/push/admin          private: how many phones are signed up, and the last alerts sent
//   POST /api/push/admin/send     private: { title, body, title_es?, body_es?, url?, only? } sends to every phone
//                                 (Spanish ones get the Spanish words when given), or only to the
//                                 phone whose push address is `only` (the "send a test to this device" button)
// The site's key pair is made the first time it's needed and kept in the store (never in the code), so there is
// nothing to set up in Netlify. Phones that have turned alerts off are dropped the next time a send reaches them.

import { getStore } from '@netlify/blobs';
import { createHash } from 'node:crypto';
import webpush from 'web-push';

const json = (b, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
const env = k => (globalThis.Netlify && Netlify.env.get(k)) || process.env[k];
const adminPw = () => env('ADMIN_PASSWORD') || env('admin_password') || env('Admin_Password');
function authed(req) {
  const want = adminPw();
  if (!want) return false;
  const got = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (got.length !== want.length) return false;
  let diff = 0; for (let i = 0; i < want.length; i++) diff |= got.charCodeAt(i) ^ want.charCodeAt(i);
  return diff === 0;
}
const str = (v, n) => String(v ?? '').replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, n);
const idOf = endpoint => createHash('sha256').update(endpoint).digest('hex').slice(0, 40);
// a push address has to be a real push service over https (Google, Apple, Mozilla, Microsoft)
function okEndpoint(e) {
  try { const u = new URL(e); return u.protocol === 'https:' && /(^|\.)(googleapis\.com|push\.apple\.com|mozilla\.com|mozaws\.net|windows\.com|notify\.windows\.com)$/.test(u.hostname); }
  catch { return false; }
}
// a link in an alert stays on this site
function okUrl(v) {
  const s = str(v, 300);
  if (!s) return '/';
  if (s.startsWith('/') && !s.startsWith('//')) return s;
  try { const u = new URL(s); if (u.hostname === 'littleappleeaston.com') return u.pathname + u.search + u.hash; } catch {}
  return '/';
}

async function keys(store) {
  let k = await store.get('vapid', { type: 'json' });
  if (!k || !k.publicKey || !k.privateKey) {
    k = webpush.generateVAPIDKeys();
    await store.setJSON('vapid', k);
    k = await store.get('vapid', { type: 'json' }); // if two phones raced, both use whichever was kept
  }
  return k;
}

export default async (req, context, store = getStore({ name: 'push', consistency: 'strong' }), send = webpush.sendNotification) => {
  const path = new URL(req.url).pathname.replace(/\/+$/, '');
  try {
    if (path === '/api/push/key' && req.method === 'GET') return json({ key: (await keys(store)).publicKey });

    if (path === '/api/push/subscribe' && req.method === 'POST') {
      const b = await req.json().catch(() => ({}));
      const s = b.sub || {};
      if (!okEndpoint(s.endpoint) || !s.keys || typeof s.keys.p256dh !== 'string' || typeof s.keys.auth !== 'string' || s.keys.p256dh.length > 200 || s.keys.auth.length > 100) return json({ error: 'That phone’s alert address didn’t look right.' }, 400);
      const id = idOf(s.endpoint);
      const had = await store.get('sub/' + id, { type: 'json' });
      await store.setJSON('sub/' + id, { sub: { endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } }, lang: b.lang === 'es' ? 'es' : 'en', created: (had && had.created) || new Date().toISOString() });
      return json({ ok: true });
    }

    if (path === '/api/push/unsubscribe' && req.method === 'POST') {
      const b = await req.json().catch(() => ({}));
      if (typeof b.endpoint === 'string' && b.endpoint) await store.delete('sub/' + idOf(b.endpoint));
      return json({ ok: true });
    }

    if (path.startsWith('/api/push/admin')) {
      if (!authed(req)) return json({ error: 'Wrong password.' }, 401);
      if (path === '/api/push/admin' && req.method === 'GET') {
        const { blobs } = await store.list({ prefix: 'sub/' });
        const log = (await store.get('log', { type: 'json' })) || [];
        return json({ count: blobs.length, log: log.slice(0, 10) });
      }
      if (path === '/api/push/admin/send' && req.method === 'POST') {
        const b = await req.json().catch(() => ({}));
        const title = str(b.title, 60), body = str(b.body, 180), url = okUrl(b.url);
        const titleEs = str(b.title_es, 60) || title, bodyEs = str(b.body_es, 180) || body;
        if (!title || !body) return json({ error: 'Add a title and a message.' }, 400);
        const k = await keys(store);
        webpush.setVapidDetails('https://littleappleeaston.com', k.publicKey, k.privateKey);
        const only = typeof b.only === 'string' && b.only ? 'sub/' + idOf(b.only) : '';
        const ids = only ? [only] : (await store.list({ prefix: 'sub/' })).blobs.map(x => x.key);
        const payload = { en: JSON.stringify({ title, body, url }), es: JSON.stringify({ title: titleEs, body: bodyEs, url }) };
        let sent = 0, gone = 0, failed = 0;
        for (let i = 0; i < ids.length; i += 25) {
          await Promise.all(ids.slice(i, i + 25).map(async key => {
            const rec = await store.get(key, { type: 'json' });
            if (!rec) return;
            try { await send(rec.sub, payload[rec.lang === 'es' ? 'es' : 'en'], { TTL: 60 * 60 * 12, urgency: 'normal' }); sent++; }
            catch (e) { if (e && (e.statusCode === 404 || e.statusCode === 410)) { gone++; await store.delete(key); } else failed++; }
          }));
        }
        if (only && !sent && !gone && !failed) return json({ error: 'This device isn’t signed up for alerts yet.' }, 404);
        if (!only) {
          const log = (await store.get('log', { type: 'json' })) || [];
          log.unshift({ at: new Date().toISOString(), title, body, url, sent, gone, failed });
          await store.setJSON('log', log.slice(0, 30));
        }
        return json({ ok: true, sent, gone, failed, test: !!only });
      }
    }
    return json({ error: 'Not found.' }, 404);
  } catch (e) {
    return json({ error: 'Something went wrong. Try again.' }, 500);
  }
};

export const config = { path: ['/api/push/key', '/api/push/subscribe', '/api/push/unsubscribe', '/api/push/admin', '/api/push/admin/*'] };
