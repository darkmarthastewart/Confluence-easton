// Offerings for the app's event tabs (New Year's Eve, Easton Restaurant Week): businesses sign up on /offerings/,
// the owner approves them in /admin/, and approved ones show on that event's screen in the app.
//   POST /api/offers/signup         public: { campaign, place?, name?, contact, email, phone?, ...the offering } (waits for review)
//   GET  /api/offers/admin          private: every sign-up, with contact details
//   POST /api/offers/admin/set      private: { id, status: 'live'|'pending', edit?: {...offering fields} } approve, edit or take down
//   POST /api/offers/admin/remove   private: { id } deletes a sign-up (and takes it out of the app)
// Approved offerings are published into the listings store as live/offer-<id>, so /api/listings serves them with
// everything else (as "offers"). Contact details never leave the offers store.
// The campaigns themselves (names, dates, when their tab shows) live in site/data/offers.json.

import { getStore } from '@netlify/blobs';
import { createHash, randomBytes } from 'node:crypto';
import { notify } from '../lib/notify.mjs';

const json = (b, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
const CAMPAIGN = /^[a-z0-9][a-z0-9-]{2,40}$/;
const SAFE_ID = /^[a-z0-9][a-z0-9-]{0,120}$/;
const env = k => (globalThis.Netlify && Netlify.env.get(k)) || process.env[k];
const adminPw = () => env('ADMIN_PASSWORD') || env('admin_password') || env('Admin_Password');

function authed(req) {
  const want = adminPw();
  if (!want) return 'unset';
  const got = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (got.length !== want.length) return false;
  let diff = 0; for (let i = 0; i < want.length; i++) diff |= got.charCodeAt(i) ^ want.charCodeAt(i);
  return diff === 0;
}

const str = (v, n) => String(v ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, n);
const url = v => { const s = str(v, 400); if (!s) return ''; const u = /^https?:\/\//i.test(s) ? s : 'https://' + s; try { const x = new URL(u); return /^https?:$/.test(x.protocol) && x.hostname.includes('.') ? x.href : ''; } catch { return ''; } };
const time = v => /^\d{2}:\d{2}$/.test(String(v || '')) ? v : '';
const ymd = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? v : '';
const list = (v, ok) => Array.isArray(v) ? [...new Set(v.filter(x => ok.includes(x)))] : [];
const KINDS_NYE = ['dinner', 'party', 'music', 'toast', 'prixfixe', 'family', 'brunch', 'other'];
const MEALS = ['lunch', 'dinner', 'brunch', 'takeout'];
const DIET = ['vegetarian', 'vegan', 'glutenfree'];

// the public part of an offering: what shows in the app
function offering(b) {
  return {
    title: str(b.title, 120),
    kinds: list(b.kinds, KINDS_NYE),
    meals: list(b.meals, MEALS),
    diet: list(b.diet, DIET),
    date: ymd(b.date),
    from: time(b.from), to: time(b.to),
    price: str(b.price, 120),
    menu: str(b.menu, 1500),
    details: str(b.details, 800),
    link: url(b.link),
    menuLink: url(b.menuLink),
    booking: ['required', 'recommended', 'walkin'].includes(b.booking) ? b.booking : '',
    ages: ['all', '21'].includes(b.ages) ? b.ages : '',
    phone: str(b.bizPhone, 30),
  };
}
const clean = o => Object.fromEntries(Object.entries(o).filter(([, v]) => Array.isArray(v) ? v.length : v !== ''));

export default async (req, context, store = getStore({ name: 'offers', consistency: 'strong' }), listings = getStore({ name: 'listings', consistency: 'strong' })) => {
  const path = new URL(req.url).pathname;

  if (path === '/api/offers/signup') {
    if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
    let b; try { b = await req.json(); } catch { return json({ error: 'Something went wrong. Try again.' }, 400); }
    if (b.website) return json({ ok: true }); // the hidden field only robots fill in
    const campaign = str(b.campaign, 41);
    if (!CAMPAIGN.test(campaign)) return json({ error: 'Pick New Year\'s Eve or Restaurant Week.' }, 400);
    const place = SAFE_ID.test(String(b.place || '')) ? b.place : '';
    const name = str(b.name, 100), contact = str(b.contact, 80), email = str(b.email, 120), phone = str(b.phone, 30);
    const o = offering(b);
    if (!place && !name) return json({ error: 'Pick your business, or type its name.' }, 400);
    if (!contact) return json({ error: 'Add your name.' }, 400);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: 'Add an email we can reach you at.' }, 400);
    if (!o.title) return json({ error: 'Give your offering a short title.' }, 400);
    if (!b.agree) return json({ error: 'Check the box to say this is real and yours to post.' }, 400);
    // a light brake: 15 sign-ups a day from one connection
    const ipKey = 'rate/' + new Date().toISOString().slice(0, 10) + '-' + createHash('sha256').update(String((context && context.ip) || req.headers.get('x-nf-client-connection-ip') || 'x')).digest('hex').slice(0, 16);
    const n = ((await store.get(ipKey, { type: 'json' })) || 0) + 1;
    if (n > 15) return json({ error: 'That\'s a lot of sign-ups at once. Try again tomorrow, or email us.' }, 429);
    await store.setJSON(ipKey, n);
    const id = campaign + '-' + (place || name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'biz') + '-' + randomBytes(3).toString('hex');
    await store.setJSON('sub/' + id, { id, campaign, place, name, contact, email, phone, offer: clean(o), status: 'pending', received: new Date().toISOString() });
    await notify({ title: 'New offering to review', message: `${campaign.startsWith('nye') ? "New Year's Eve" : 'Restaurant Week'}: ${o.title}`, tags: ['fork_and_knife'], click: 'https://littleappleeaston.com/admin/#offers' });
    return json({ ok: true });
  }

  if (!path.startsWith('/api/offers/admin')) return json({ error: 'not found' }, 404);
  const ok = authed(req);
  if (ok === 'unset') return json({ error: 'Set ADMIN_PASSWORD in Netlify first.' }, 503);
  if (!ok) return json({ error: 'Wrong password.' }, 401);

  if (path === '/api/offers/admin' && req.method === 'GET') {
    const { blobs } = await store.list({ prefix: 'sub/' });
    const subs = (await Promise.all(blobs.map(x => store.get(x.key, { type: 'json' })))).filter(Boolean);
    subs.sort((a, b) => String(b.received).localeCompare(String(a.received)));
    return json({ subs });
  }
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  let b; try { b = await req.json(); } catch { return json({ error: 'bad json' }, 400); }
  if (!SAFE_ID.test(String(b.id || ''))) return json({ error: 'bad id' }, 400);
  const s = await store.get('sub/' + b.id, { type: 'json' });
  if (!s) return json({ error: 'not found' }, 404);

  if (path === '/api/offers/admin/set') {
    if (b.edit) {
      s.offer = clean(offering({ ...s.offer, ...b.edit }));
      if (typeof b.edit.name === 'string') s.name = str(b.edit.name, 100);
      if (typeof b.edit.place === 'string') s.place = SAFE_ID.test(b.edit.place) ? b.edit.place : '';
    }
    if (b.status === 'live' || b.status === 'pending') s.status = b.status;
    await store.setJSON('sub/' + s.id, s);
    if (s.status === 'live') {
      const entry = { id: s.id, campaign: s.campaign, ...(s.place ? { place: s.place } : { name: s.name }), ...s.offer, listed: s.listed || new Date().toISOString().slice(0, 10) };
      s.listed = entry.listed; await store.setJSON('sub/' + s.id, s);
      await listings.setJSON('live/offer-' + s.id, { kind: 'offer', entry, from: 'offerings' });
    } else await listings.delete('live/offer-' + s.id);
    return json({ ok: true, sub: s });
  }
  if (path === '/api/offers/admin/remove') {
    await Promise.all([store.delete('sub/' + s.id), listings.delete('live/offer-' + s.id)]);
    return json({ ok: true });
  }
  return json({ error: 'not found' }, 404);
};

export const config = { path: ['/api/offers/signup', '/api/offers/admin', '/api/offers/admin/*'] };
