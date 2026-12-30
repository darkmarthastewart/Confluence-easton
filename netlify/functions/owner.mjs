// Owner pages: a business, creative or independent pro signs up, Aerin approves it in /admin/, and then they can
// update their own listing, photos, events and Small Bites at /owner/.
//
//   POST /api/owner/signup    { name, email, phone, password, kind: place|artist, listing, note }  asks for an account
//   POST /api/owner/login     { email, password }  → { token }  (a signed token, kept on their phone)
//   POST /api/owner/forgot    { email }  lets Aerin know; she sends a new-password link from /admin/
//   POST /api/owner/reset     { code, password }  sets a new password from that link
//   GET  /api/owner/me        Bearer token → the account, their listing as the app shows it, their events and Small Bites
//   POST /api/owner/photo     Bearer → { slot: 1|2|3|logo|flier, data: image dataURL }  → { url }
//   POST /api/owner/save      Bearer → { kind: listing|event|bite, entry, remove? }  publishes it (or takes it down)
//
//   Admin (Bearer ADMIN_PASSWORD):
//   GET  /api/owner/admin/list               every account (no passwords)
//   POST /api/owner/admin/set   { id, status: ok|off|pending, listing?, kind? }  approve, turn off, or change their listing
//   POST /api/owner/admin/welcome { id }     sends (or re-sends) the welcome email. Approving an owner sends it once by itself.
//   POST /api/owner/admin/reset { id }       → a one-time link to set a new password (good for 7 days)
//   POST /api/owner/admin/manager { name, email (or a login name), password?, scope: all|market }  (scope none, set by hand: no businesses)  a manager account: any business (e.g. a
//                                            social media manager), or the Easton Public Market and its vendors. No password → a link to set one
//   POST /api/owner/admin/remove { id }      deletes the account (their listing stays)
//   POST /api/owner/admin/edit { id, name, email (or login name), phone?, scope?: all|market|none, welcomed?: true|false }
//                                            fixes an account's details. For managers, also what they can update, and a note that you sent their welcome email by hand.
//   POST /api/owner/admin/set   { id, perms: [events, artists, board] }  extra rights for a manager:
//        events  add events anywhere in town (?space=events), and change or take down the ones they added
//        artists change any artist (?space=artist&artist=id) and add new ones (POST /api/owner/new-artist)
//        board   pin notes and photos on the bulletin board (?space=board), and take down their own
//
// Store "listings": owner/{id} the account; owner-email/{sha256 of email} → id; owner-reset/{code}; owner-fail/{email hash}.
// Edits land in live/ just like /admin/ edits (whole: true), so the app, the sitemap and /admin/ all see them.

import { getStore } from '@netlify/blobs';
import crypto from 'node:crypto';
import { notify } from '../lib/notify.mjs';
import { sendMail, welcomeEmail, mailReady } from '../lib/mail.mjs';

const json = (b, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
const env = k => (globalThis.Netlify && Netlify.env.get(k)) || process.env[k];
const SAFE_ID = /^[a-z0-9][a-z0-9-]{0,120}$/, DAY = /^\d{4}-\d{2}-\d{2}$/, HM = /^\d{2}:\d{2}$/;
const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const sha = s => crypto.createHash('sha256').update(String(s)).digest('hex');
const mailKey = e => sha(String(e || '').trim().toLowerCase());
// ADMIN_PASSWORD, spelled in capitals or not (the same names /api/admin/ accepts)
const adminPw = () => env('ADMIN_PASSWORD') || env('admin_password') || env('Admin_Password') || '';
const secret = () => { const s = env('OWNER_SECRET') || adminPw(); return s ? sha('owner-token:' + s) : ''; };
const str = (v, n) => String(v ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, n);
const link = u => { u = str(u, 300); if (!u) return ''; if (!/^https?:\/\//i.test(u)) u = 'https://' + u.replace(/^\/+/, ''); try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch { return ''; } };
const slug = s => String(s).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'x';

function hashPw(pw, salt = crypto.randomBytes(16).toString('hex')) { return { salt, hash: crypto.scryptSync(String(pw), salt, 32).toString('hex') }; }
const pwOK = (pw, rec) => { if (!rec || !rec.salt) return false; const h = crypto.scryptSync(String(pw), rec.salt, 32); return crypto.timingSafeEqual(h, Buffer.from(rec.hash, 'hex')); };
function sign(acct) {
  const body = Buffer.from(JSON.stringify({ id: acct.id, v: acct.pwv || 0, exp: Date.now() + 60 * 864e5 })).toString('base64url');
  return body + '.' + crypto.createHmac('sha256', secret()).update(body).digest('base64url');
}
function unsign(tok) {
  const [body, sig] = String(tok || '').split('.'); if (!body || !sig || !secret()) return null;
  const want = crypto.createHmac('sha256', secret()).update(body).digest('base64url');
  if (sig.length !== want.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(want))) return null;
  try { const t = JSON.parse(Buffer.from(body, 'base64url').toString()); return t.exp > Date.now() ? t : null; } catch { return null; }
}
const adminOK = req => { const want = adminPw(); const got = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, ''); return !!want && got.length === want.length && crypto.timingSafeEqual(Buffer.from(got), Buffer.from(want)); };
const PERMS = ['events', 'artists', 'board'];
const pub = a => ({ id: a.id, role: a.role || 'owner', scope: a.scope, perms: a.perms || [], name: a.name, email: a.email, phone: a.phone, kind: a.kind, listing: a.listing, listingName: a.listingName, note: a.note, status: a.status, created: a.created, last: a.last, welcomed: a.welcomed, welcomedByHand: a.welcomedByHand, welcomeErr: a.welcomeErr });

// the app's data, as published: the built-in lists from the site, with fixes, then what's in live/
async function siteData(origin, store) {
  const get = (p, fb) => fetch(origin + p).then(r => r.ok ? r.json() : fb).catch(() => fb);
  const [places, artists, events, bites, fixes, feed] = await Promise.all([get('/data/places.json', []), get('/data/artists.json', []), get('/data/events.json', []), get('/data/bites.json', {}), get('/data/fixes.json', {}), get('/api/downtown-events', {})]);
  const { blobs } = await store.list({ prefix: 'live/' });
  const live = (await Promise.all(blobs.map(b => store.get(b.key, { type: 'json' }).then(v => v && { key: b.key, ...v })))).filter(Boolean);
  const merge = (base, kind, fx) => {
    const m = new Map(base.filter(x => x && x.id).map(x => [x.id, { entry: fx && fx[x.id] ? { ...x, ...fx[x.id] } : x, from: 'repo' }]));
    if (kind === 'event') ((feed && feed.events) || []).forEach(x => { if (x && x.id && !m.has(x.id)) m.set(x.id, { entry: x, from: 'feed' }); });
    live.filter(l => l.kind === kind && l.entry && l.entry.id).forEach(l => { const was = m.get(l.entry.id); m.set(l.entry.id, { entry: was && !l.entry.whole ? { ...was.entry, ...l.entry } : l.entry, from: was ? was.from : 'added', key: l.key }); });
    return m;
  };
  return { place: merge(places, 'place', fixes.places), artist: merge(artists, 'artist', fixes.artists), event: merge(events, 'event', fixes.events), bite: merge((bites && bites.bites) || [], 'bite') };
}

// what an owner may change, per kind (everything else on the listing is kept as it is)
const HOURS = v => v === 'closed' || /^(\d\d:\d\d-\d\d:\d\d)(,\d\d:\d\d-\d\d:\d\d)*$/.test(v);
function cleanListing(kind, inp, cur) {
  const e = { ...cur };
  // only what was sent changes (a photo save sends just the photos)
  const set = (k, v, src = k) => { if (!(src in inp)) return; if (v === '' || v == null || (Array.isArray(v) && !v.length)) delete e[k]; else e[k] = v; };
  if (kind === 'place') {
    if (str(inp.name, 80)) e.name = str(inp.name, 80); set('blurb', str(inp.blurb, 600)); set('phone', str(inp.phone, 30)); set('url', link(inp.url)); set('instagram', link(inp.instagram));
    if ('price' in inp && ['', '$', '$$', '$$$', '$$$$'].includes(inp.price)) set('price', inp.price);
    if (cur.type === 'pro') { set('rate', str(inp.rate, 120)); if ('serves' in inp && ['', 'Comes to you', 'Clients come to them', 'Online', 'In person and online'].includes(inp.serves)) set('serves', inp.serves); }
    if (inp.hours === null) delete e.hours;
    else if (inp.hours && typeof inp.hours === 'object') {
      const byDay = {}; for (const d of DAYS) { const v = str(inp.hours[d], 60).toLowerCase().replace(/\s+/g, ''); if (v) { if (!HOURS(v)) throw new Error(`Hours “${v}” should look like 09:00-17:00, or say closed.`); byDay[d] = v; } }
      const vals = Object.values(byDay);
      if (!vals.length) delete e.hours;
      else { const cnt = {}; vals.forEach(v => cnt[v] = (cnt[v] || 0) + 1); const def = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0]; e.hours = { default: def }; DAYS.forEach(d => { const v = byDay[d] || 'closed'; if (v !== def) e.hours[d] = v; }); }
    }
  } else {
    if (str(inp.name, 80)) e.name = str(inp.name, 80); set('medium', str(inp.medium, 80)); set('bio', str(inp.bio, 800)); set('url', link(inp.url)); set('see', str(inp.see, 120));
    set('phone', str(inp.phone, 30)); if ('hire' in inp) e.hire = inp.hire === true; set('rate', str(inp.rate, 120));
  }
  // photos: only ones already on the listing, or ones this listing's owner uploaded
  const okPic = u => typeof u === 'string' && (u === cur.photo || u === cur.logo || (cur.photos || []).includes(u) || new RegExp(`^/api/photo/live/${cur.id}-o[1-3l][a-z0-9]*\\?v=[a-z0-9]+$`).test(u));
  if ('photos' in inp) { const ps = (Array.isArray(inp.photos) ? inp.photos : []).filter(okPic).slice(0, 3); set('photo', ps[0], 'photos'); set('photos', ps.slice(1)); }
  if ('logo' in inp) set('logo', okPic(inp.logo) ? inp.logo : '');
  // an artist with their own site (chalkborg.art): the banner, the two shop photos, the whole gallery and the two lists
  // of spots. Pictures: this artist's uploads (-os…), or ones already in the repo under /img/artists/<id>/.
  if (kind === 'artist' && cur.site) {
    const okSite = u => typeof u === 'string' && (okPic(u) || new RegExp(`^/api/photo/live/${cur.id}-os[hfbg][a-z0-9]*\\?v=[a-z0-9]+$`).test(u) || new RegExp(`^/img/artists/${cur.id}/[a-z0-9-]+\\.(jpg|jpeg|png|webp)$`).test(u));
    for (const k of ['hero', 'front', 'back']) if (k in inp) set(k, okSite(inp[k]) ? inp[k] : '');
    if ('pics' in inp) e.pics = [...new Set((Array.isArray(inp.pics) ? inp.pics : []).filter(okSite))].slice(0, 60);
    const names = v => (Array.isArray(v) ? v : []).map(x => str(x, 80)).filter(Boolean).slice(0, 20);
    if ('spots' in inp) e.spots = names(inp.spots);
    if ('popups' in inp) e.popups = names(inp.popups);
  }
  if (!e.verified && !e.listed) e.verified = new Date().toISOString().slice(0, 10); // the owner manages it: that's confirmed
  e.whole = true; // (a listing hidden in /admin/ stays hidden)
  return e;
}
function cleanEvent(inp, acct, cur) {
  const e = cur ? { ...cur } : { by: acct.id };
  const title = str(inp.title, 100); if (!title) throw new Error('Give the event a name.');
  e.title = title; e.desc = str(inp.desc, 800); e.url = link(inp.url); e.price = str(inp.price, 40); e.free = /^free$/i.test(e.price); if (e.free) e.price = '';
  e.cats = (Array.isArray(inp.cats) ? inp.cats : []).filter(c => ['music', 'art', 'family', 'food'].includes(c));
  const start = str(inp.start, 5), end = str(inp.end, 5);
  if (!HM.test(start)) throw new Error('Add a start time.'); if (end && !HM.test(end)) throw new Error('The end time doesn’t look right.');
  if (end && end === start) throw new Error('Starts and Ends are the same time.');
  delete e.repeat; delete e.dates; delete e.date; delete e.start; delete e.end; delete e.inDays; delete e.sourceName;
  if (inp.repeat === 'weekly') {
    const wd = (Array.isArray(inp.weekdays) ? inp.weekdays : []).filter(d => DAYS.includes(d)); if (!wd.length) throw new Error('Tick the days it happens every week.');
    const from = DAY.test(inp.from || '') ? inp.from : new Date().toISOString().slice(0, 10), until = DAY.test(inp.until || '') ? inp.until : '';
    if (until && until < from) throw new Error('Until is before Starting.');
    e.repeat = { weekdays: wd, from, start }; if (until) e.repeat.until = until; if (end) e.repeat.end = end;
  } else {
    const ds = [...new Set((Array.isArray(inp.dates) ? inp.dates : []).filter(d => DAY.test(d)))].sort().slice(0, 60);
    if (!ds.length) throw new Error('Pick a date.');
    e.date = ds[0]; if (ds.length > 1) e.dates = ds; e.start = start; if (end) e.end = end;
  }
  Object.keys(e).forEach(k => { if (e[k] === '' || e[k] == null) delete e[k]; });
  e.whole = true;
  return e;
}
function cleanBite(inp, place, cur) {
  const e = cur ? { ...cur } : {};
  e.place = place; e.offer = str(inp.offer, 60); if (!e.offer) throw new Error('The special needs a big line.');
  e.details = str(inp.details, 120); e.fine = str(inp.fine, 140); e.type = inp.type === 'special' ? 'special' : 'happy';
  const days = (Array.isArray(inp.days) ? inp.days : []).filter(d => DAYS.includes(d)); if (days.length && days.length < 7) e.days = days; else delete e.days;
  e.from = HM.test(inp.from || '') ? inp.from : ''; e.to = HM.test(inp.to || '') ? inp.to : '';
  if (e.from && e.to && e.from === e.to) throw new Error('"From" and "Until" are the same time. Leave both empty for all day.');
  e.start = DAY.test(inp.start || '') ? inp.start : ''; e.end = DAY.test(inp.end || '') ? inp.end : '';
  if (e.start && e.end && e.end < e.start) throw new Error('Ends on is before Starts on.');
  delete e.limit;
  Object.keys(e).forEach(k => { if (e[k] === '' || e[k] == null) delete e[k]; });
  e.whole = true;
  return e;
}

export default async (req, context, store = getStore({ name: 'listings', consistency: 'strong' })) => {
  const url = new URL(req.url), path = url.pathname, origin = url.origin;
  if (!secret()) return json({ error: 'Owner logins aren’t set up yet.' }, 503);
  const body = req.method === 'POST' ? await req.json().catch(() => null) : null;
  if (req.method === 'POST' && !body) return json({ error: 'bad request' }, 400);
  const getAcct = id => SAFE_ID.test(id || '') ? store.get(`owner/${id}`, { type: 'json' }) : null;
  const byEmail = async email => { const id = await store.get(`owner-email/${mailKey(email)}`, { type: 'text' }); return id ? getAcct(id) : null; };

  // ---------- admin ----------
  if (path.startsWith('/api/owner/admin/')) {
    if (!adminOK(req)) return json({ error: 'Wrong password.' }, 401);
    if (path === '/api/owner/admin/list') {
      const { blobs } = await store.list({ prefix: 'owner/' });
      const all = (await Promise.all(blobs.map(b => store.get(b.key, { type: 'json' })))).filter(Boolean).map(pub);
      return json({ owners: all.sort((a, b) => String(b.created).localeCompare(String(a.created))) });
    }
    if (path === '/api/owner/admin/manager') {
      const email = str(body && body.email, 120).toLowerCase(), name = str(body && body.name, 80), pw = String((body && body.password) || ''), scope = body && body.scope === 'market' ? 'market' : 'all';
      // a login name is fine for a manager (like tomatillosocial.com): letters, numbers, dots, dashes, @
      if (!name || !/^[a-z0-9@._+-]{3,120}$/.test(email)) return json({ error: 'Add their name, and an email or login name (letters, numbers, dots).' }, 400);
      if (pw && pw.length < 8) return json({ error: 'The password needs at least 8 characters.' }, 400);
      if (await byEmail(email)) return json({ error: 'That email or login name already has an account.' }, 409);
      const m = { id: crypto.randomBytes(6).toString('hex'), role: 'manager', scope, name, email, kind: 'place', listing: '', listingName: scope === 'market' ? 'Easton Public Market and its vendors' : 'Any business',
        pw: hashPw(pw || crypto.randomBytes(24).toString('hex')), pwv: 0, status: 'ok', created: new Date().toISOString() };
      await store.setJSON(`owner/${m.id}`, m); await store.set(`owner-email/${mailKey(email)}`, m.id);
      if (pw) return json({ ok: true, owner: pub(m) });
      const code = crypto.randomBytes(18).toString('base64url');
      await store.setJSON(`owner-reset/${code}`, { id: m.id, exp: Date.now() + 7 * 864e5 });
      return json({ ok: true, owner: pub(m), link: `${origin}/owner/#reset=${code}` });
    }
    const a = await getAcct(body && body.id); if (!a) return json({ error: 'No such account.' }, 404);
    const welcome = async acct => {
      if (!mailReady()) { acct.welcomeErr = 'Email sending isn’t set up yet.'; return; }
      try { const m = await welcomeEmail(origin, acct); const r = await sendMail({ to: acct.email, ...m });
        if (r.ok) { acct.welcomed = new Date().toISOString(); delete acct.welcomeErr; } else acct.welcomeErr = r.error;
      } catch (e) { acct.welcomeErr = e.message || 'Not sent.'; }
    };
    if (path === '/api/owner/admin/set') {
      const was = a.status;
      if (['ok', 'off', 'pending'].includes(body.status)) a.status = body.status;
      if (Array.isArray(body.perms)) { if (a.role !== 'manager') return json({ error: 'Only manager accounts get these.' }, 400); a.perms = PERMS.filter(p => body.perms.includes(p)); }
      if (body.listing !== undefined) { if (!SAFE_ID.test(body.listing || '') || !['place', 'artist'].includes(body.kind)) return json({ error: 'Pick their listing.' }, 400); a.listing = body.listing; a.kind = body.kind; a.listingName = str(body.listingName, 120) || a.listingName; }
      // the first time an owner is approved, the welcome email goes out by itself (managers get a log-in name, not this)
      if (was !== 'ok' && a.status === 'ok' && a.role !== 'manager' && !a.welcomed) await welcome(a);
      await store.setJSON(`owner/${a.id}`, a); return json({ ok: true, owner: pub(a) });
    }
    if (path === '/api/owner/admin/welcome') {
      if (a.role === 'manager' || !/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(a.email || '')) return json({ error: 'This account has no email address to send to.' }, 400);
      await welcome(a); await store.setJSON(`owner/${a.id}`, a);
      return a.welcomed && !a.welcomeErr ? json({ ok: true, owner: pub(a) }) : json({ error: a.welcomeErr || 'Not sent.', owner: pub(a) }, 502);
    }
    if (path === '/api/owner/admin/reset') {
      const code = crypto.randomBytes(18).toString('base64url');
      await store.setJSON(`owner-reset/${code}`, { id: a.id, exp: Date.now() + 7 * 864e5 });
      return json({ ok: true, link: `${origin}/owner/#reset=${code}` });
    }
    if (path === '/api/owner/admin/edit') {
      const manager = a.role === 'manager';
      const name = str(body.name, 80), email = str(body.email, 120).toLowerCase();
      if (!name) return json({ error: 'Add their name.' }, 400);
      if (manager ? !/^[a-z0-9@._+-]{3,120}$/.test(email) : !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: manager ? 'Add an email or login name (letters, numbers, dots).' : 'Add a real email.' }, 400);
      if (email !== String(a.email || '').toLowerCase()) {
        const other = await byEmail(email);
        if (other && other.id !== a.id) return json({ error: 'That email or login name already has an account.' }, 409);
        await store.delete(`owner-email/${mailKey(a.email)}`); await store.set(`owner-email/${mailKey(email)}`, a.id); a.email = email;
      }
      a.name = name;
      if (body.phone !== undefined) a.phone = str(body.phone, 30);
      if (manager && ['all', 'market', 'none'].includes(body.scope) && body.scope !== a.scope) {
        a.scope = body.scope;
        a.listingName = { all: 'Any business', market: 'Easton Public Market and its vendors', none: 'No businesses: only what\u2019s ticked below' }[a.scope];
      }
      if (manager && body.welcomed === true && !a.welcomed) { a.welcomed = new Date().toISOString(); a.welcomedByHand = true; delete a.welcomeErr; }
      if (manager && body.welcomed === false) { delete a.welcomed; delete a.welcomedByHand; }
      await store.setJSON(`owner/${a.id}`, a); return json({ ok: true, owner: pub(a) });
    }
    if (path === '/api/owner/admin/remove') { await store.delete(`owner/${a.id}`); await store.delete(`owner-email/${mailKey(a.email)}`); return json({ ok: true }); }
    return json({ error: 'not found' }, 404);
  }

  // ---------- signing up and logging in ----------
  if (path === '/api/owner/signup') {
    const email = str(body.email, 120).toLowerCase(), name = str(body.name, 80), pw = String(body.password || '');
    if (!name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: 'Add your name and a real email.' }, 400);
    if (pw.length < 8) return json({ error: 'Pick a password with at least 8 characters.' }, 400);
    if (!['place', 'artist'].includes(body.kind) || !SAFE_ID.test(body.listing || '')) return json({ error: 'Pick your listing.' }, 400);
    if (await byEmail(email)) return json({ error: 'That email already has an account. Log in instead, or tap Forgot password.' }, 409);
    const d = await siteData(origin, store), item = d[body.kind].get(body.listing);
    if (!item || item.entry.hidden || item.entry.example) return json({ error: 'Pick your listing from the list.' }, 400);
    const a = { id: crypto.randomBytes(6).toString('hex'), name, email, phone: str(body.phone, 30), kind: body.kind, listing: body.listing, listingName: item.entry.name, note: str(body.note, 400),
      pw: hashPw(pw), pwv: 0, status: 'pending', created: new Date().toISOString() };
    await store.setJSON(`owner/${a.id}`, a); await store.set(`owner-email/${mailKey(email)}`, a.id);
    await notify({ title: 'Owner sign-up to approve', message: `Someone signed up to manage ${item.entry.name}. Check it's really them, then approve it in admin.`, tags: ['key'], click: 'https://littleappleeaston.com/admin/' });
    return json({ ok: true });
  }
  if (path === '/api/owner/login') {
    const email = str(body.email, 120).toLowerCase(), fk = `owner-fail/${mailKey(email)}`;
    const fail = (await store.get(fk, { type: 'json' })) || { n: 0, at: 0 };
    if (fail.n >= 8 && Date.now() - fail.at < 15 * 60e3) return json({ error: 'Too many tries. Wait 15 minutes, or tap Forgot password.' }, 429);
    const a = await byEmail(email);
    if (!a || !pwOK(body.password || '', a.pw)) { await store.setJSON(fk, { n: (Date.now() - fail.at < 15 * 60e3 ? fail.n : 0) + 1, at: Date.now() }); return json({ error: 'That email and password don’t match.' }, 401); }
    await store.delete(fk);
    if (a.status === 'pending') return json({ error: 'Your account is waiting to be approved. We check it’s really you first, usually within a day.' }, 403);
    if (a.status !== 'ok') return json({ error: 'This account is turned off. Get in touch with Little Apple.' }, 403);
    a.last = new Date().toISOString(); await store.setJSON(`owner/${a.id}`, a);
    return json({ ok: true, token: sign(a) });
  }
  if (path === '/api/owner/forgot') {
    const a = await byEmail(body.email);
    if (a) await notify({ title: 'Owner forgot their password', message: `The owner of ${a.listingName || 'a listing'} needs a new-password link. Make one in admin.`, tags: ['key'], click: 'https://littleappleeaston.com/admin/' });
    return json({ ok: true }); // the same answer either way, so this can't be used to find out who has an account
  }
  if (path === '/api/owner/reset') {
    const code = str(body.code, 60), r = /^[A-Za-z0-9_-]{20,60}$/.test(code) ? await store.get(`owner-reset/${code}`, { type: 'json' }) : null;
    if (!r || r.exp < Date.now()) return json({ error: 'This link has expired. Ask Little Apple for a new one.' }, 400);
    if (String(body.password || '').length < 8) return json({ error: 'Pick a password with at least 8 characters.' }, 400);
    const a = await getAcct(r.id); if (!a) return json({ error: 'No such account.' }, 404);
    a.pw = hashPw(body.password); a.pwv = (a.pwv || 0) + 1; if (a.status === 'pending') a.status = 'ok';
    await store.setJSON(`owner/${a.id}`, a); await store.delete(`owner-reset/${code}`);
    return a.status === 'ok' ? json({ ok: true, token: sign(a) }) : json({ error: 'Password changed, but this account is turned off.' }, 403);
  }

  // ---------- logged in ----------
  const t = unsign((req.headers.get('authorization') || '').replace(/^Bearer\s+/i, ''));
  const a = t && await getAcct(t.id);
  if (!a || (a.pwv || 0) !== t.v) return json({ error: 'Please log in again.' }, 401);
  if (a.status !== 'ok') return json({ error: 'This account isn’t turned on.' }, 403);
  const d = await siteData(origin, store), manager = a.role === 'manager';
  const can = p => manager && (a.perms || []).includes(p), space = url.searchParams.get('space') || '';
  const today0 = new Date().toISOString().slice(0, 10);
  const placeList = () => [...d.place.values()].filter(r => !r.entry.hidden && !r.entry.example && r.entry.lat != null).map(r => ({ id: r.entry.id, name: r.entry.name })).sort((x, y) => x.name.localeCompare(y.name));
  const artistList = () => [...d.artist.values()].filter(r => !r.entry.hidden && !r.entry.example && r.entry.name).map(r => ({ id: r.entry.id, name: r.entry.name, sub: r.entry.medium || '', site: !!r.entry.site })).sort((x, y) => x.name.localeCompare(y.name));
  const meInfo = () => ({ name: a.name, email: a.email, kind: 'place', manager: true, scope: a.scope || 'all', perms: a.perms || [] });
  // a new artist, from a manager who may add them
  if (path === '/api/owner/new-artist') {
    if (!can('artists')) return json({ error: 'This account can’t add artists.' }, 403);
    if (!body) return json({ error: 'bad request' }, 400);
    try {
      const name = str(body.name, 80); if (!name) throw new Error('Give the artist a name.');
      let id = slug(name); if (d.artist.has(id) || d.place.has(id)) id = (id.slice(0, 54) + '-' + crypto.randomBytes(2).toString('hex'));
      const entry = cleanListing('artist', body, { id, name }); delete entry.verified; // a manager wrote it, not the artist
      entry.added = today0;
      await store.setJSON(`live/artist-${id}`, { kind: 'artist', entry, from: 'owner-' + a.id });
      await notify({ title: 'A manager added an artist', message: `${a.name} added ${name} to Little Apple.` });
      return json({ ok: true, entry });
    } catch (e) { return json({ error: e.message }, 400); }
  }
  // the bulletin board: notes and photos this manager pinned
  if (space === 'board') {
    if (!can('board')) return json({ error: 'This account can’t pin to the bulletin board.' }, 403);
    const { blobs } = await store.list({ prefix: 'live/note-' });
    const mineN = (await Promise.all(blobs.map(b => store.get(b.key, { type: 'json' }).then(v => v && { key: b.key, ...v })))).filter(v => v && v.entry && v.entry.by === a.id);
    if (path === '/api/owner/me') return json({ me: { ...meInfo(), space }, listing: { id: 'board', name: 'The bulletin board' }, notes: mineN.map(v => v.entry).sort((x, y) => String(y.listed).localeCompare(String(x.listed))), places: placeList() });
    if (path === '/api/owner/photo') {
      const m = String(body.data || '').match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
      if (!m) return json({ error: 'That photo didn’t come through. Try a JPG or PNG.' }, 400);
      const buf = Buffer.from(m[2], 'base64'); if (buf.length > 3e6) return json({ error: 'That photo is too big.' }, 400);
      const k = `note-${a.id}-${crypto.randomBytes(3).toString('hex')}`;
      await store.set(`photos/live/${k}`, buf, { metadata: { type: m[1] } });
      return json({ ok: true, url: `/api/photo/live/${k}?v=${Date.now().toString(36)}` });
    }
    if (path === '/api/owner/save' && body.kind === 'note') {
      if (body.remove) { const v = mineN.find(x => x.entry.id === (body.entry && body.entry.id)); if (!v) return json({ error: 'That isn’t one of your notes.' }, 403); await store.delete(v.key); return json({ ok: true }); }
      const text = str(body.entry && body.entry.text, 280), photo = body.entry && body.entry.photo;
      const okPhoto = typeof photo === 'string' && new RegExp(`^/api/photo/live/note-${a.id}-[a-f0-9]{6}\\?v=[a-z0-9]+$`).test(photo);
      if (!text && !okPhoto) return json({ error: 'Write a note or add a photo.' }, 400);
      const pl = str(body.entry.place, 120), who = str(body.entry.name, 40);
      const id = `${today0}-${slug(who || a.name).slice(0, 30)}-${crypto.randomBytes(3).toString('hex')}`;
      const entry = { kind: 'note', id, listed: today0, by: a.id };
      if (text) entry.text = text; if (okPhoto) entry.photo = photo; if (who) entry.name = who; if (pl && d.place.has(pl)) entry.place = pl;
      await store.setJSON(`live/note-${id}`, { kind: 'note', entry, from: 'owner-' + a.id });
      await notify({ title: 'A manager pinned a note', message: `${a.name} pinned ${text ? `“${text.slice(0, 80)}”` : 'a photo'} on the bulletin board.` });
      return json({ ok: true, entry });
    }
    return json({ error: 'not found' }, 404);
  }
  if (space === 'events' && !can('events')) return json({ error: 'This account can’t add events around town.' }, 403);
  if (space === 'artist' && !can('artists')) return json({ error: 'This account can’t change artists.' }, 403);
  const inScope = e => a.scope !== 'none' && !e.hidden && !e.example && e.type !== 'creative' && (a.scope !== 'market' || e.id === 'market' || e.inMarket); // scope none: artists/events/board only, no businesses
  const bizList = () => [...d.place.values()].filter(r => inScope(r.entry)).map(r => ({ id: r.entry.id, name: r.entry.name, sub: r.entry.sub || '' })).sort((x, y) => x.name.localeCompare(y.name));
  // a manager works on one business at a time: the one picked (?listing=), any business in the app
  let mine;
  if (manager && space === 'events') { a.kind = 'space'; a.listing = 'mgr-' + a.id; a.listingName = 'events around town'; mine = { entry: { id: a.listing, name: 'Events around town' } }; }
  else if (manager && space === 'artist') {
    const pick = url.searchParams.get('artist') || '', it = SAFE_ID.test(pick) ? d.artist.get(pick) : null;
    if (!it || it.entry.example) return json({ error: 'Pick an artist first.' }, 400);
    a.kind = 'artist'; a.listing = it.entry.id; a.listingName = it.entry.name;
  } else if (manager) {
    const pick = url.searchParams.get('listing') || '', it = SAFE_ID.test(pick) ? d.place.get(pick) : null;
    if (!it || !inScope(it.entry)) {
      if (path === '/api/owner/me') return json({ me: meInfo(), businesses: a.scope === 'none' ? [] : bizList(), artists: can('artists') ? artistList() : undefined, listing: null });
      return json({ error: 'Pick a business first.' }, 400);
    }
    a.kind = 'place'; a.listing = it.entry.id; a.listingName = it.entry.name; // for this request only (not saved)
  }
  if (!mine) mine = d[a.kind].get(a.listing);
  if (!mine) return json({ error: 'We couldn’t find your listing. Get in touch with Little Apple.' }, 404);
  const isPlace = a.kind === 'place';
  const myEvent = r => r && (((!manager || a.kind === 'space') && r.entry.by === a.id) || (isPlace && r.entry.place === a.listing));
  const myBite = r => r && isPlace && r.entry.place === a.listing && !r.entry.example;
  const today = new Date().toISOString().slice(0, 10);
  const lastDay = e => e.repeat ? (e.repeat.until || '9999') : [...(e.dates || []), e.date || ''].sort().pop() || '9999';
  const put = async (rec) => { await store.setJSON(rec.key, rec.val); };

  if (path === '/api/owner/me') {
    const evs = [...d.event.values()].filter(myEvent).filter(r => !r.entry.hidden && lastDay(r.entry) >= today).map(r => ({ ...r.entry, from: r.from }));
    const bites = [...d.bite.values()].filter(myBite).filter(r => !r.entry.hidden).map(r => r.entry);
    const places = [...d.place.values()].filter(r => !r.entry.hidden && !r.entry.example && r.entry.lat != null).map(r => ({ id: r.entry.id, name: r.entry.name })).sort((x, y) => x.name.localeCompare(y.name));
    return json({ me: { name: a.name, email: a.email, kind: a.kind, manager, scope: a.scope || 'all', perms: a.perms || [], space }, listing: mine.entry, events: evs, bites, places: isPlace ? [] : places, businesses: manager && a.scope !== 'none' ? bizList() : undefined });
  }
  if (path === '/api/owner/photo') {
    const slot = { 1: 'o1', 2: 'o2', 3: 'o3', logo: 'ol', flier: 'of' + crypto.randomBytes(3).toString('hex'),
      ...(a.kind === 'artist' && mine.entry.site ? { hero: 'osh', front: 'osf', back: 'osb', gallery: 'osg' + crypto.randomBytes(3).toString('hex') } : {}) }[body.slot];
    const m = String(body.data || '').match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
    if (!slot || !m) return json({ error: 'That photo didn’t come through. Try a JPG or PNG.' }, 400);
    const buf = Buffer.from(m[2], 'base64'); if (buf.length > 3e6) return json({ error: 'That photo is too big.' }, 400);
    await store.set(`photos/live/${a.listing}-${slot}`, buf, { metadata: { type: m[1] } });
    return json({ ok: true, url: `/api/photo/live/${a.listing}-${slot}?v=${Date.now().toString(36)}` });
  }
  if (path === '/api/owner/save') {
    try {
      let kind, entry, key;
      if (body.kind === 'listing' && a.kind === 'space') return json({ error: 'bad request' }, 400);
      if (body.kind === 'listing') { kind = a.kind; entry = cleanListing(kind, body.entry || {}, mine.entry); key = `live/${kind}-${a.listing}`; }
      else if (body.kind === 'event') {
        const id = body.entry && body.entry.id, cur = id ? d.event.get(id) : null;
        if (id && !myEvent(cur)) return json({ error: 'That isn’t one of your events.' }, 403);
        if (body.remove) {
          if (!cur) return json({ error: 'not found' }, 404);
          if (cur.from === 'added' && cur.key) await store.delete(cur.key); else await store.setJSON(`live/event-${id}`, { kind: 'event', entry: { ...cur.entry, hidden: true, whole: true }, from: 'owner-' + a.id });
          return json({ ok: true });
        }
        entry = cleanEvent(body.entry || {}, a, cur && cur.entry);
        if (isPlace) { entry.place = a.listing; delete entry.where; }
        else { const venue = str(body.entry.place, 120); if (venue && d.place.has(venue)) { entry.place = venue; delete entry.where; } else { delete entry.place; entry.where = str(body.entry.where, 120); if (!entry.where) throw new Error('Pick where it is, or type it in.'); } }
        entry.id = cur ? cur.entry.id : (slug(entry.title) + '-' + (entry.date || entry.repeat.from)).slice(0, 100);
        if (!cur && d.event.has(entry.id)) entry.id = (entry.id.slice(0, 90) + '-' + crypto.randomBytes(2).toString('hex'));
        if (body.entry.photo === null) delete entry.photo; else if (typeof body.entry.photo === 'string' && (body.entry.photo === (cur && cur.entry.photo) || new RegExp(`^/api/photo/live/${a.listing}-of[a-z0-9]+\\?v=[a-z0-9]+$`).test(body.entry.photo))) entry.photo = body.entry.photo;
        kind = 'event'; key = `live/event-${entry.id}`;
      } else if (body.kind === 'bite') {
        if (!isPlace) return json({ error: 'Small Bites are for businesses.' }, 400);
        const id = body.entry && body.entry.id, cur = id ? d.bite.get(id) : null;
        if (id && !myBite(cur)) return json({ error: 'That isn’t one of your Small Bites.' }, 403);
        if (body.remove) { if (cur && cur.key) await store.delete(cur.key); else if (cur) await store.setJSON(`live/bite-${id}`, { kind: 'bite', entry: { ...cur.entry, hidden: true, whole: true } }); return json({ ok: true }); }
        entry = cleanBite(body.entry || {}, a.listing, cur && cur.entry);
        entry.id = cur ? cur.entry.id : (a.listing + '-' + slug(entry.offer)).slice(0, 100).replace(/-$/, '');
        kind = 'bite'; key = `live/bite-${entry.id}`;
      } else return json({ error: 'bad request' }, 400);
      const was = await store.get(key, { type: 'json' });
      const val = { kind, entry, from: 'owner-' + a.id }; if (was && was.track) val.track = was.track;
      if (kind === 'bite' && !val.track) val.track = crypto.randomUUID().replace(/-/g, '').slice(0, 20);
      await put({ key, val });
      await notify({ title: 'An owner updated Little Apple', message: manager ? `${a.name} (manager) changed ${kind === 'event' ? 'an event at ' : kind === 'bite' ? 'a Small Bite at ' : 'the listing for '}${a.listingName}.` : `${a.listingName || 'An owner'} changed ${kind === 'event' ? 'an event' : kind === 'bite' ? 'a Small Bite' : 'their listing'}. It's live; check it in admin if you like.`, tags: ['pencil2'], click: 'https://littleappleeaston.com/admin/', priority: 2 });
      return json({ ok: true, entry });
    } catch (e) { console.warn('owner save refused:', a.listing, body && body.kind, e.message); return json({ error: e.message }, 400); }
  }
  return json({ error: 'not found' }, 404);
};

export const config = { path: ['/api/owner/*'] };
