// Pages for search engines (and people who land from them): one page per place, pages by kind and by
// neighborhood, the next two weeks of events, and the sitemap. They're built on request from the same data the app
// uses (site/data/*.json, the listings businesses send in, the downtown calendars), so a change to a listing shows
// here as soon as the cache turns over. The app itself stays one page; these just link into it.
const SITE = 'https://littleappleeaston.com';
const TZ = 'America/New_York';
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const AREAS = { downtown: 'Downtown', 'west-ward': 'West Ward', 'college-hill': 'College Hill', southside: 'South Side' };
const AREA_SLUG = { downtown: 'downtown', 'west-ward': 'west-ward', 'college-hill': 'college-hill', southside: 'south-side' };
// Phillipsburg spots sit across the free bridge in New Jersey, so they never get called Easton
const isNJ = p => p.area === 'pburg' || /,\s*NJ\b/.test(String(p.addr || ''));
const town = p => isNJ(p) ? 'Phillipsburg, NJ' : 'Easton, PA';
const SLUG_AREA = Object.fromEntries(Object.entries(AREA_SLUG).map(([a, s]) => [s, a]));

// the topic pages: what people search for, and which places belong on each
const TOPICS = {
  eat: { h1: 'Restaurants, cafes & bars in Easton, PA', short: 'Eat & drink', has: p => p.type === 'food',
    lede: 'Where to eat and drink in Easton, Pennsylvania: restaurants, coffee, sweets and bars, with hours, addresses and what’s open right now.' },
  shop: { h1: 'Shops & boutiques in Easton, PA', short: 'Shop', has: p => p.type === 'shop',
    lede: 'Independent shops in Easton, Pennsylvania: boutiques, gifts, antiques, books and specialty stores, with hours and addresses.' },
  services: { h1: 'Local services in Easton, PA', short: 'Services', has: p => p.type === 'service' || p.type === 'pro',
    lede: 'Salons, wellness, fitness, studios and other local services in Easton, Pennsylvania, with hours and contact details.' },
  'things-to-do': { h1: 'Things to do in Easton, PA', short: 'Things to do', has: p => ['landmark', 'outdoors', 'creative'].includes(p.type),
    lede: 'Museums, landmarks, parks and places to explore in Easton, Pennsylvania. For what’s on this week, see the events page.' },
  market: { h1: 'Easton Public Market vendors', short: 'Easton Public Market', has: p => p.inMarket || p.id === 'market',
    lede: 'Every vendor inside the Easton Public Market at 325 Northampton St., with hours and what they serve.' },
};

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const abs = u => !u ? '' : /^https?:/.test(u) ? u : SITE + u;
const toMin = hm => { const [h, m] = String(hm).split(':').map(Number); return h * 60 + (m || 0); };
const fmt = m => { m = ((m % 1440) + 1440) % 1440; const h = Math.floor(m / 60), mm = m % 60, ap = h < 12 ? 'AM' : 'PM', h12 = h % 12 || 12; return mm ? `${h12}:${String(mm).padStart(2, '0')} ${ap}` : `${h12} ${ap}`; };

// Easton's date and time right now
function eastonNow() {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map(p => [p.type, p.value]));
  const ymd = `${parts.year}-${parts.month}-${parts.day}`;
  return { ymd, min: Number(parts.hour) * 60 + Number(parts.minute), dow: new Date(ymd + 'T12:00:00Z').getUTCDay() };
}
const addDays = (ymd, n) => { const d = new Date(ymd + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const dowOf = ymd => new Date(ymd + 'T12:00:00Z').getUTCDay();
// the UTC offset in Easton on a given day (-05:00 in winter, -04:00 in summer), for event times
function offset(ymd) {
  const d = new Date(ymd + 'T17:00:00Z');
  const h = Number(new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: '2-digit', hourCycle: 'h23' }).format(d));
  const o = h - 17; return (o < 0 ? '-' : '+') + String(Math.abs(o)).padStart(2, '0') + ':00';
}
const longDate = ymd => new Date(ymd + 'T12:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric' });

// ---- the data, merged the way the app merges it ----
const mergeById = (base, extra) => { const out = base.slice(), at = Object.fromEntries(out.map((x, i) => [x.id, i])); (extra || []).forEach(x => { if (x && x.id in at) out[at[x.id]] = x.whole ? x : { ...out[at[x.id]], ...x }; else if (x && x.id) out.push(x); }); return out; };
async function load(origin) {
  const get = (p, fallback) => fetch(origin + p).then(r => r.ok ? r.json() : fallback).catch(() => fallback);
  const [pl, ev, fixes, pub, feed] = await Promise.all([get('/data/places.json', []), get('/data/events.json', []), get('/data/fixes.json', {}), get('/api/listings', null), get('/api/downtown-events', null)]);
  let places = pl, events = ev;
  if (pub) { places = mergeById(places, pub.places); events = mergeById(events, pub.events); }
  const fix = (list, f) => (f ? list.map(x => f[x.id] && !x.whole ? { ...x, ...f[x.id] } : x) : list).filter(x => x && !x.hidden);
  places = fix(places, fixes.places).filter(p => p && p.id && p.name && !p.example);
  events = fix(events, fixes.events).filter(e => e && e.id && e.title && !e.example);
  // doubles removed in fixes.json or merged in /admin/ (movedTo): their events follow, and their pages redirect
  const mv = { ...(fixes.moved || {}) };
  ((pub && pub.places) || []).forEach(p => { if (p && p.movedTo) mv[p.id] = p.movedTo; });
  events = events.map(e => mv[e.place] ? { ...e, place: mv[e.place] } : e);
  const P = Object.fromEntries(places.map(p => [p.id, p]));
  const mine = new Set(((pub && pub.events) || []).map(e => e && e.id));
  if (feed && Array.isArray(feed.events)) events = events.concat(feed.events.filter(e => e && e.title && e.date && !mine.has(e.id)));
  return { places, events: events.filter(e => !e.place || P[e.place]), P, mv };
}

// ---- hours ----
function rangesFor(p, dow) {
  if (!p.hours) return null;
  const s = p.hours[DAYS[dow]] ?? p.hours.default;
  if (s == null) return null; // a day nobody has told us about
  if (!s || s === 'closed') return [];
  return s.split(',').map(r => { const [a, b] = r.trim().split('-'); let o = toMin(a), c = toMin(b); if (c <= o) c += 1440; return [o, c]; });
}
const dayHours = (p, d) => { const r = rangesFor(p, d); if (r == null) return 'Not listed yet'; return r.length ? r.map(([o, c]) => `${fmt(o)} – ${fmt(c)}`).join(', ') : 'Closed'; };
function openingSpec(p) {
  if (!p.hours) return undefined;
  const out = [];
  for (let d = 0; d < 7; d++) for (const [o, c] of rangesFor(p, d) || []) out.push({ '@type': 'OpeningHoursSpecification', dayOfWeek: 'https://schema.org/' + DAY_NAMES[d], opens: `${String(Math.floor(o / 60)).padStart(2, '0')}:${String(o % 60).padStart(2, '0')}`, closes: `${String(Math.floor((c % 1440) / 60)).padStart(2, '0')}:${String(c % 60).padStart(2, '0')}` });
  return out.length ? out : undefined;
}

// ---- events in the next n days ----
const norm = t => String(t).toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '');
function upcoming(events, days, now) {
  const out = [];
  for (let i = 0; i < days; i++) {
    const ymd = addDays(now.ymd, i), dow = dowOf(ymd), month = Number(ymd.slice(5, 7));
    for (const ev of events) {
      let hit = false;
      if (ev.repeat) { const r = ev.repeat; hit = (r.weekdays || []).includes(DAYS[dow]) && (!r.months || r.months.includes(month)) && (!r.from || ymd >= r.from) && (!r.until || ymd <= r.until); }
      else if (Array.isArray(ev.dates) && ev.dates.length) hit = ev.dates.includes(ymd);
      else if (ev.date) hit = ev.date === ymd;
      if (!hit) continue;
      const start = ev.repeat ? ev.repeat.start : ev.start, end = ev.repeat ? ev.repeat.end : ev.end;
      if (i === 0 && end && toMin(end) <= now.min) continue;
      const o = { ...ev, ymd, start, end };
      // the same event from two calendars ("Waitress" and "Waitress at the State Theatre" at 7 PM): keep the first
      const key = norm(o.title);
      if (out.some(x => x.ymd === ymd && (x.start || '') === (o.start || '') && (norm(x.title).includes(key) || key.includes(norm(x.title))))) continue;
      out.push(o);
    }
  }
  return out.sort((a, b) => (a.ymd + (a.start || '00:00')).localeCompare(b.ymd + (b.start || '00:00')));
}

// ---- schema.org ----
const KIND = p => {
  const s = String(p.sub || '').toLowerCase();
  if (p.type === 'food') return /coffee|cafe|café/.test(s) ? 'CafeOrCoffeeShop' : /bar|pub|nightlife|brew|wine/.test(s) ? 'BarOrPub' : /sweet|bak|dessert|ice cream|chocolate/.test(s) ? 'Bakery' : 'Restaurant';
  if (p.type === 'shop') return 'Store';
  if (/lodging|hotel|inn/.test(s)) return 'LodgingBusiness';
  if (p.type === 'landmark' || p.type === 'outdoors') return /museum/.test(s) ? 'Museum' : 'TouristAttraction';
  return 'LocalBusiness';
};
function address(p) {
  const m = String(p.addr || '').match(/^(.*?),\s*([^,]+),\s*([A-Z]{2})\s*(\d{5})?/);
  return m ? { '@type': 'PostalAddress', streetAddress: m[1], addressLocality: m[2], addressRegion: m[3], postalCode: m[4] || undefined, addressCountry: 'US' }
    : p.addr ? { '@type': 'PostalAddress', streetAddress: p.addr, addressLocality: 'Easton', addressRegion: 'PA', addressCountry: 'US' } : undefined;
}
const photosOf = p => [p.photo, ...(p.photos || []), p.cardPhoto].filter(Boolean);
const ig = p => p.instagram ? 'https://www.instagram.com/' + String(p.instagram).replace(/^@/, '') + '/' : '';
function placeLD(p) {
  return { '@context': 'https://schema.org', '@type': KIND(p), '@id': `${SITE}/places/${p.id}/`, name: p.name, description: p.blurb || undefined,
    url: `${SITE}/places/${p.id}/`, sameAs: [p.url, ig(p)].filter(Boolean), telephone: p.phone || undefined, address: address(p),
    geo: p.lat && p.lng ? { '@type': 'GeoCoordinates', latitude: p.lat, longitude: p.lng } : undefined,
    image: photosOf(p).concat(p.logo || []).map(abs), priceRange: p.price || undefined, openingHoursSpecification: openingSpec(p),
    containedInPlace: p.inMarket ? { '@type': 'Place', name: 'Easton Public Market', address: '325 Northampton St., Easton, PA 18042' } : undefined };
}
function eventLD(e, P) {
  const pl = e.place && P[e.place], off = offset(e.ymd);
  const pic = pl ? (photosOf(pl)[0] || pl.logo) : e.image, at = pl ? pl.name : e.where;
  const named = at && e.title.toLowerCase().includes(at.split(/[\s&,’']/)[0].toLowerCase());
  return { '@context': 'https://schema.org', '@type': 'Event', name: e.title,
    description: e.desc || `${e.title}${at && !named ? ' at ' + at : ''}, Easton, PA.`, image: pic ? [abs(pic)] : undefined,
    startDate: e.start ? `${e.ymd}T${e.start}:00${off}` : e.ymd, endDate: e.end ? `${e.ymd}T${e.end}:00${off}` : undefined,
    eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    isAccessibleForFree: e.free ? true : undefined, url: e.url || `${SITE}/events/`,
    location: { '@type': 'Place', name: pl ? pl.name : (e.where || 'Easton, PA'), address: pl ? pl.addr : (e.addr || e.where || 'Easton, PA') } };
}
const crumbs = list => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: list.map(([name, url], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + url })) });
const ld = obj => `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;


// ---- what makes each place page its own: walking times, open days, and a short "about" built only from listing facts ----
const LANDMARKS = [['centre-square', 'Centre Square'], ['market', 'the Easton Public Market'], ['state', 'the State Theatre']];
const meters = (a, b) => { const R = 6371000, t = x => x * Math.PI / 180, dl = t(b.lat - a.lat), dn = t(b.lng - a.lng);
  const h = Math.sin(dl / 2) ** 2 + Math.cos(t(a.lat)) * Math.cos(t(b.lat)) * Math.sin(dn / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
// a walk on city streets: about 80 m a minute, and streets aren't straight lines (x1.3)
const walkMin = (a, b) => (a && b && a.lat && b.lat && a.lng && b.lng) ? Math.max(1, Math.round(meters(a, b) * 1.3 / 80)) : null;
const walkTxt = m => m == null ? '' : m <= 1 ? 'about a 1-minute walk' : `about a ${m}-minute walk`;
// lower-case a category for a sentence, but keep cuisines that are proper names (Mexican, Peruvian…)
const lc = t => String(t).split(' ').map(w => /^(Mexican|Chinese|Italian|Peruvian|Mediterranean|Thai|Japanese|Indian|Puerto|Rican|Dominican|Brazilian|Korean|Vietnamese|Greek|Middle|Eastern|Jamaican|Caribbean|American|Latin|Asian|Turkish|Lebanese|Salvadoran|Colombian|Cuban|Spanish|French|German|Irish|Polish|Filipino|Ethiopian|Haitian|Venezuelan|Ecuadorian|Honduran|Guatemalan|African|Nepali|Pakistani|Afghan|Halal)$/.test(w) ? w : w.toLowerCase()).join(' ');
const joinAnd = l => l.length < 2 ? (l[0] || '') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1];
function openDays(p) {
  if (!p.hours) return '';
  const order = [1, 2, 3, 4, 5, 6, 0], open = order.filter(d => (rangesFor(p, d) || []).length), shut = order.filter(d => !open.includes(d) && rangesFor(p, d) != null);
  if (!open.length) return '';
  if (open.length === 7) return 'It’s open every day of the week.';
  // a run of days in a row reads as "Wednesday through Sunday"
  const idx = open.map(d => order.indexOf(d)), run = idx.every((v, i) => !i || v === idx[i - 1] + 1);
  const days = run && open.length > 2 ? `${DAY_NAMES[open[0]]} through ${DAY_NAMES[open[open.length - 1]]}` : joinAnd(open.map(d => DAY_NAMES[d]));
  return `It’s open ${days}${shut.length && shut.length < 4 ? ` and closed ${joinAnd(shut.map(d => DAY_NAMES[d]))}` : ''}.`;
}
// a page with nothing on it but a name: kept out of search (noindex, not in the sitemap) until the business adds something
const thin = (p, data) => !p.blurb && !p.hours && !p.phone && !p.url && !p.instagram && !photosOf(p).length && !p.logo
  && !data.events.some(e => e.place === p.id);
function aboutPara(p, data, evCount) {
  const area = AREAS[p.area || 'downtown'] || 'Downtown', bits = [], nj = isNJ(p);
  const kind = p.sub && !['Service', 'Shop'].includes(p.sub) ? ` It’s listed under ${lc(p.sub)} in Little Apple.` : '';
  const street = String(p.addr || '').replace(/,?\s*(Easton|Phillipsburg)\b.*$/i, '').trim();
  const at = p.inMarket ? ', inside the Easton Public Market at 325 Northampton St' : street && street !== p.name ? `, at ${street}` : '';
  bits.push((nj ? `${p.name} is in downtown Phillipsburg, New Jersey, just over the free bridge from Easton${at}` : `${p.name} is in ${area === 'Downtown' ? 'downtown' : area} Easton, Pennsylvania${at}`).replace(/\.$/, '') + `.${kind}`);
  const walks = LANDMARKS.filter(([id]) => id !== p.id && !(p.inMarket && id === 'market')).map(([id, name]) => [walkMin(p, data.P[id]), name]).filter(([m]) => m != null && m <= 25);
  if (walks.length) bits.push(`From here it’s ${walks.map(([m, n], i) => `${i ? m + ' minutes' : walkTxt(m)} to ${n}`).join(', ').replace(/, ([^,]*)$/, ' and $1')}.`);
  const od = openDays(p); if (od) bits.push(od);
  if (evCount) bits.push(`There ${evCount === 1 ? 'is 1 event' : `are ${evCount} events`} coming up here, listed below.`);
  return bits.join(' ');
}

// ---- the page ----
const CSS = `@font-face{font-family:Grandstander;src:url(/assets/fonts/grandstander-latin-900-normal.woff2) format("woff2");font-weight:900;font-display:swap}
@font-face{font-family:Grandstander;src:url(/assets/fonts/grandstander-latin-700-normal.woff2) format("woff2");font-weight:700;font-display:swap}
@font-face{font-family:"Covered By Your Grace";src:url(/assets/fonts/covered-by-your-grace-latin-400-normal.woff2) format("woff2");font-display:swap}
:root{--paper:#F4E2CE;--ink:#1E1A18;--soft:#5E554E;--wine:#941818;--lime:#8DC21F}
*{box-sizing:border-box}[hidden]{display:none!important}html{-webkit-text-size-adjust:100%}
body{margin:0;background:#211714 url(/img/brick.jpg) center/700px;color:var(--ink);font:17px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif}
a{color:var(--wine)}
.top{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 16px;max-width:880px;margin:0 auto}
.top img{height:52px;width:auto;display:block}
.cta{display:inline-block;background:var(--wine);color:#FBEFE2;font:900 15px/1 Grandstander,sans-serif;letter-spacing:.04em;text-decoration:none;padding:11px 16px 12px;border-radius:10px;box-shadow:0 0 0 2px var(--paper),0 0 0 4px var(--wine)}
.cta.lime{background:var(--lime);color:#111;box-shadow:0 0 0 2px var(--paper),0 0 0 4px #4f6e0f}
main{max-width:880px;margin:0 auto 24px;padding:0 16px}
.card{background:var(--paper);border-radius:6px;padding:22px 20px;box-shadow:0 10px 28px rgba(0,0,0,.45);margin-bottom:18px}
.crumb{font:700 13px/1.3 Grandstander,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:var(--soft);margin:0 0 10px}
.crumb a{color:var(--soft);text-decoration:none}.crumb a:hover{text-decoration:underline}
h1{font:900 clamp(30px,7vw,46px)/1.05 Grandstander,sans-serif;color:var(--wine);margin:0 0 6px}
h2{font:900 22px/1.15 Grandstander,sans-serif;margin:22px 0 10px}
.sub{font:700 14px/1.3 Grandstander,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#B0602F;margin:0 0 12px}
.lede{font-size:18px}
.hand{font-family:"Covered By Your Grace",cursive;font-size:24px;line-height:1.2}
.status{display:inline-block;font:900 13px/1 Grandstander,sans-serif;letter-spacing:.14em;border:2px solid;border-radius:8px;padding:5px 9px;margin:0 0 12px}
.status.on{color:var(--wine)}.status.off{color:#8a7f76}
.pics{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:14px 0}
.pics img{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:4px;display:block;background:#e8d6c0}
.logo{width:84px;height:84px;object-fit:contain;background:#fff;border-radius:50%;border:3px solid #fff;box-shadow:0 0 0 2px var(--wine);float:right;margin:0 0 10px 12px}
dl{display:grid;grid-template-columns:max-content 1fr;gap:6px 14px;margin:0}dt{font-weight:700}dd{margin:0}
table{border-collapse:collapse;width:100%;max-width:420px}td{padding:4px 0;border-bottom:1px dashed rgba(30,26,24,.18)}td:first-child{font-weight:700;width:9em}
tr.today td{color:var(--wine)}
.btns{display:flex;flex-wrap:wrap;gap:12px;margin:16px 0 4px}
.list{list-style:none;padding:0;margin:0;display:grid;gap:10px}
.list li{display:flex;gap:12px;align-items:flex-start;background:rgba(255,255,255,.45);border-radius:6px;padding:10px}
.list img{width:72px;height:72px;object-fit:cover;border-radius:4px;flex:none;background:#e8d6c0}
.list b{font:900 18px/1.15 Grandstander,sans-serif;display:block}.list b a{color:var(--ink);text-decoration:none}.list b a:hover{text-decoration:underline}
.list small{color:var(--soft);display:block}
.day{font:900 18px/1.2 Grandstander,sans-serif;color:var(--wine);margin:18px 0 8px}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin:0;padding:0;list-style:none}
.chips a{display:inline-block;background:rgba(148,24,24,.08);border:1.5px solid rgba(148,24,24,.35);border-radius:999px;padding:5px 12px;text-decoration:none;font:700 14px/1.2 Grandstander,sans-serif}
footer{max-width:880px;margin:0 auto;padding:4px 16px 40px;color:#F4E2CE;font-size:14px}footer a{color:#F4E2CE}
@media (max-width:520px){.logo{width:64px;height:64px}}`;

const NAV = `<h2>Explore Easton</h2><ul class="chips">${Object.entries(TOPICS).map(([s, t]) => `<li><a href="/${s}/">${esc(t.short)}</a></li>`).join('')}<li><a href="/events/">Events this week</a></li>${Object.entries(AREA_SLUG).map(([a, s]) => `<li><a href="/neighborhoods/${s}/">${esc(AREAS[a])}</a></li>`).join('')}<li><a href="/places/">Every place, A–Z</a></li></ul>`;

// Google shows about 160 characters of a description: cut at a word and end with an ellipsis rather than mid-word
const clip = (s, n = 158) => !s || s.length <= n ? s : s.slice(0, s.lastIndexOf(' ', n - 1)).replace(/[\s,;:·–-]+$/, '') + '…';
function page({ title, desc, path, image, body, head = '', foot = '' }) {
  desc = clip(desc && String(desc).replace(/\s+/g, ' ').trim());
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${SITE}${path}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Little Apple Easton"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${SITE}${path}"><meta property="og:image" content="${esc(abs(image) || SITE + '/og.png')}"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#211714"><link rel="icon" href="/icon-192.png"><link rel="apple-touch-icon" href="/apple-touch-icon.png">
<style>${CSS}</style>${head}</head><body>
<header class="top"><a href="/"><img src="/img/logo-small.png" alt="Little Apple Easton" width="480" height="169"></a><a class="cta lime" href="/">Open the app</a></header>
<main>${body}<div class="card">${NAV}</div></main>
<footer>Little Apple Easton: what’s open, what’s on and where to go in Easton, Pennsylvania. Free, in English and Spanish, no download. <a href="/privacy/">Privacy</a> · <a href="/join/">Get listed</a></footer>${foot}
</body></html>`;
}
const where = p => [p.sub, isNJ(p) ? 'Phillipsburg, NJ' : AREAS[p.area] && `${AREAS[p.area]} Easton`].filter(Boolean).join(' · ');
const row = p => { const ph = photosOf(p)[0] || p.logo; return `<li>${ph ? `<img src="${esc(ph)}" alt="" loading="lazy" width="72" height="72">` : ''}<div><b><a href="/places/${esc(p.id)}/">${esc(p.name)}</a></b><small>${esc(where(p))}</small>${p.addr ? `<small>${esc(p.addr)}</small>` : ''}</div></li>`; };
const evRow = (e, P) => { const pl = e.place && P[e.place]; return `<li><div><b>${pl ? `<a href="/places/${esc(pl.id)}/">${esc(e.title)}</a>` : esc(e.title)}</b><small>${esc([e.start && (fmt(toMin(e.start)) + (e.end ? ' – ' + fmt(toMin(e.end)) : '')), pl ? pl.name : e.where, e.free && 'Free'].filter(Boolean).join(' · '))}</small>${e.url ? `<small><a href="${esc(e.url)}" rel="noopener">Details</a></small>` : ''}</div></li>`; };
// "Open now" is worked out in the visitor's browser from the hours, so a cached page is never wrong about it
const statusScript = p => p.hours ? `<script>(function(){var H=${JSON.stringify(p.hours)},D=['sun','mon','tue','wed','thu','fri','sat'];function r(d){var s=H[D[d]]!==undefined?H[D[d]]:H.default;if(!s||s==='closed')return[];return s.split(',').map(function(x){var a=x.trim().split('-'),o=t(a[0]),c=t(a[1]);if(c<=o)c+=1440;return[o,c]})}function t(h){var a=h.split(':');return a[0]*60+(+a[1]||0)}
var n=new Date(new Date().toLocaleString('en-US',{timeZone:'America/New_York'})),m=n.getHours()*60+n.getMinutes(),d=n.getDay(),on=r(d).some(function(x){return m>=x[0]&&m<x[1]})||r((d+6)%7).some(function(x){return x[1]>1440&&m<x[1]-1440});
var el=document.getElementById('status');if(el){el.textContent=on?'OPEN NOW':'CLOSED NOW';el.className='status '+(on?'on':'off');el.hidden=false}var tr=document.querySelector('tr[data-d="'+d+'"]');if(tr)tr.className='today'})();</script>` : '';

function placePage(p, data, now) {
  const topic = Object.entries(TOPICS).find(([s, t]) => s !== 'market' && t.has(p)) || ['places', { short: 'All places' }];
  const pics = photosOf(p).slice(0, 3);
  const evs = upcoming(data.events.filter(e => e.place === p.id), 30, now).slice(0, 6);
  // the same kind of place, closest first; then whatever else is right around the corner
  const dist = q => p.lat && q.lat ? meters(p, q) : 1e9;
  const near = data.places.filter(q => q.id !== p.id && q.type === p.type && (q.area || 'downtown') === (p.area || 'downtown')).sort((a, b) => dist(a) - dist(b)).slice(0, 6);
  const corner = p.lat ? data.places.filter(q => q.id !== p.id && q.type !== p.type && q.lat && walkMin(p, q) <= 4 && !thin(q, data)).sort((a, b) => dist(a) - dist(b)).slice(0, 4) : [];
  const about = aboutPara(p, data, evs.length);
  const lead = p.blurb ? p.blurb + ' ' : about.split('. ').slice(0, 2).join('. ').replace(/\.?$/, '. ');
  const tail = `${p.hours ? 'Hours, directions' : 'Address, directions'}${p.phone ? ', phone' : ''} and more on Little Apple Easton.`;
  const desc = (lead + tail).length <= 158 ? lead + tail : (lead + `${p.hours ? 'Hours' : 'Address'} and directions on Little Apple Easton.`).length <= 158 ? lead + `${p.hours ? 'Hours' : 'Address'} and directions on Little Apple Easton.` : lead.trim();
  const rowW = q => row(q).replace('</div></li>', `${walkMin(p, q) != null && walkMin(p, q) <= 25 ? `<small>${esc(walkTxt(walkMin(p, q)))}</small>` : ''}</div></li>`);
  const order = [1, 2, 3, 4, 5, 6, 0];
  const body = `<article class="card">
<p class="crumb"><a href="/">Little Apple Easton</a> › <a href="/${topic[0]}/">${esc(topic[1].short)}</a></p>
${p.logo ? `<img class="logo" src="${esc(p.logo)}" alt="${esc(p.name)} logo" width="84" height="84">` : ''}
<h1>${esc(p.name)}</h1><p class="sub">${esc(where(p))}${p.inMarket ? ' · Inside the Easton Public Market' : ''}</p>
<span id="status" class="status" hidden></span>
${p.blurb ? `<p class="lede">${esc(p.blurb)}</p>` : ''}
<p>${esc(about)}</p>
${pics.length ? `<div class="pics">${pics.map((u, i) => `<img src="${esc(u)}" alt="${esc(p.name)}${i ? '' : ' in ' + town(p)}" loading="${i ? 'lazy' : 'eager'}">`).join('')}</div>` : ''}
<dl>${p.addr ? `<dt>Address</dt><dd><a href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(p.lat && p.lng ? p.lat + ',' + p.lng : p.addr)}" rel="noopener">${esc(p.addr)}</a></dd>` : ''}
${p.phone ? `<dt>Phone</dt><dd><a href="tel:${esc(String(p.phone).replace(/[^0-9+]/g, ''))}">${esc(p.phone)}</a></dd>` : ''}
${p.url ? `<dt>Website</dt><dd><a href="${esc(p.url)}" rel="noopener">${esc(String(p.url).replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, ''))}</a></dd>` : ''}
${p.instagram ? `<dt>Instagram</dt><dd><a href="${esc(ig(p))}" rel="noopener">@${esc(String(p.instagram).replace(/^@/, ''))}</a></dd>` : ''}
${p.price ? `<dt>Price</dt><dd>${esc(p.price)}</dd>` : ''}</dl>
${p.hours ? `<h2>Hours</h2><table>${order.map(d => `<tr data-d="${d}"><td>${DAY_NAMES[d]}</td><td>${esc(dayHours(p, d))}</td></tr>`).join('')}</table>` : ''}
<div class="btns"><a class="cta" href="/#place-${esc(p.id)}">See it in Little Apple</a>${p.addr ? `<a class="cta lime" href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(p.lat && p.lng ? p.lat + ',' + p.lng : p.addr)}" rel="noopener">Directions</a>` : ''}</div>
</article>
${evs.length ? `<section class="card"><h2 style="margin-top:0">Coming up at ${esc(p.name)}</h2><ul class="list">${evs.map(e => evRow({ ...e, title: e.title + ' · ' + longDate(e.ymd) }, data.P)).join('')}</ul></section>` : ''}
${near.length ? `<section class="card"><h2 style="margin-top:0">Similar spots nearby</h2><ul class="list">${near.map(rowW).join('')}</ul></section>` : ''}
${corner.length ? `<section class="card"><h2 style="margin-top:0">Right around the corner</h2><ul class="list">${corner.map(rowW).join('')}</ul></section>` : ''}`;
  const t1 = `${p.name}, ${p.inMarket ? 'Easton Public Market' : town(p)}: ${p.hours ? 'hours & directions' : 'address & directions'}`;
  return page({ title: t1.length <= 42 ? `${t1} · Little Apple Easton` : t1, desc, path: `/places/${p.id}/`, image: pics[0] || p.logo,
    body, head: (thin(p, data) ? '<meta name="robots" content="noindex, follow">' : '') + ld(placeLD(p)) + ld(crumbs([['Little Apple Easton', '/'], [topic[1].short, `/${topic[0]}/`], [p.name, `/places/${p.id}/`]])), foot: statusScript(p) });
}

function listIntro(list) {
  const areas = Object.keys(AREAS).map(a => [AREAS[a], list.filter(p => (p.area || 'downtown') === a).length]).filter(([, n]) => n);
  const subs = {}; list.forEach(p => { if (p.sub && !['Service', 'Shop'].includes(p.sub)) subs[p.sub] = (subs[p.sub] || 0) + 1; });
  const top = Object.entries(subs).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k]) => lc(k));
  const hrs = list.filter(p => p.hours).length, wk = list.filter(p => p.hours && ((rangesFor(p, 6) || []).length || (rangesFor(p, 0) || []).length)).length;
  return [areas.length > 1 ? `They’re spread across ${joinAnd(areas.map(([a, n]) => `${a} (${n})`))}.` : '',
    top.length > 1 ? `You’ll find ${top.join(', ')} and more.` : '',
    hrs >= list.length / 3 ? `${hrs} list their hours here${wk ? `, and ${wk} are open on the weekend` : ''}. Each page has the address, directions and what’s nearby.` : 'Each page has the address, directions and what’s nearby.'].filter(Boolean).join(' ');
}
function listPage({ path, h1, lede, list, title, crumb }) {
  const byName = list.slice().sort((a, b) => a.name.localeCompare(b.name));
  const body = `<section class="card"><p class="crumb"><a href="/">Little Apple Easton</a> › ${esc(crumb)}</p><h1>${esc(h1)}</h1><p class="lede">${esc(lede)}</p>
<p>${esc(listIntro(byName))}</p>
<p class="hand">${byName.length} places, all free to browse in Little Apple.</p><ul class="list">${byName.map(row).join('')}</ul></section>`;
  const itemList = { '@context': 'https://schema.org', '@type': 'ItemList', name: h1, itemListElement: byName.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE}/places/${p.id}/`, name: p.name })) };
  return page({ title, desc: lede, path, body, head: ld(itemList) + ld(crumbs([['Little Apple Easton', '/'], [crumb, path]])) });
}

function eventsPage(data, now) {
  const list = upcoming(data.events, 14, now), days = [...new Set(list.map(e => e.ymd))];
  const lede = 'What’s happening in Easton, Pennsylvania over the next two weeks: music, markets, art, family events and more, from the downtown calendars and local spots.';
  const body = `<section class="card"><p class="crumb"><a href="/">Little Apple Easton</a> › Events</p><h1>Events in Easton, PA this week</h1><p class="lede">${esc(lede)}</p>
${days.length ? days.map(d => `<p class="day">${esc(longDate(d))}</p><ul class="list">${list.filter(e => e.ymd === d).map(e => evRow(e, data.P)).join('')}</ul>`).join('') : '<p>Nothing listed yet. Check back soon.</p>'}
<div class="btns"><a class="cta" href="/#events">See every event in the app</a></div></section>`;
  return page({ title: 'Events in Easton, PA this week: things to do · Little Apple Easton', desc: lede, path: '/events/', body,
    head: list.slice(0, 60).map(e => ld(eventLD(e, data.P))).join('') + ld(crumbs([['Little Apple Easton', '/'], ['Events', '/events/']])) });
}

function sitemap(data, now) {
  const urls = ['/', '/events/', '/places/', ...Object.keys(TOPICS).map(s => `/${s}/`), ...Object.values(AREA_SLUG).map(s => `/neighborhoods/${s}/`), ...data.places.filter(p => !thin(p, data)).map(p => `/places/${p.id}/`), '/takeovers/', '/join/'];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `<url><loc>${SITE}${u}</loc><lastmod>${now.ymd}</lastmod></url>`).join('\n')}\n</urlset>\n`;
}

// The two artist domains (chalkborg.art, yippecallestudio.art) are aliases of this site. Each gets its own one-page
// sitemap, with the artist's pictures listed so they can show up in image search.
const ARTIST_HOSTS = { 'chalkborg.art': 'chalkborg', 'yippecallestudio.art': 'patricia-porter' };
async function artistSitemap(host, origin, now) {
  const id = ARTIST_HOSTS[host];
  const get = f => fetch(`${origin}/data/${f}`).then(r => r.json()).catch(() => null);
  const [artists, takeovers] = await Promise.all([get('artists.json'), get('takeovers.json')]);
  const a = (artists || []).find(x => x.id === id) || ((takeovers && takeovers.sponsors) || []).find(x => x.artist === id) || {};
  const imgs = [a.photo, ...(a.gallery || []).map(g => g && g.img)].filter(Boolean).filter((u, i, l) => l.indexOf(u) === i).slice(0, 40);
  const x = u => u.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n<url><loc>https://${host}/</loc><lastmod>${now.ymd}</lastmod>${imgs.map(u => `<image:image><image:loc>${x(SITE + u)}</image:loc></image:image>`).join('')}</url>\n</urlset>\n`;
}

const CACHE = { 'Cache-Control': 'public, max-age=0, must-revalidate', 'Netlify-CDN-Cache-Control': 'public, durable, s-maxage=1800, stale-while-revalidate=86400' };
const html = (s, status = 200) => new Response(s, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', ...CACHE } });

export default async req => {
  const url = new URL(req.url), path = url.pathname.replace(/\/+$/, '') || '/';
  // one address per page: always with the trailing slash
  if (!url.pathname.endsWith('/') && path !== '/sitemap.xml') return Response.redirect(`${url.origin}${path}/`, 301);
  if (path === '/sitemap.xml' && ARTIST_HOSTS[url.hostname]) return new Response(await artistSitemap(url.hostname, url.origin, eastonNow()), { headers: { 'Content-Type': 'application/xml; charset=utf-8', ...CACHE } });
  const data = await load(url.origin), now = eastonNow();
  if (path === '/sitemap.xml') return new Response(sitemap(data, now), { headers: { 'Content-Type': 'application/xml; charset=utf-8', ...CACHE } });
  if (path === '/events') return html(eventsPage(data, now));
  if (path === '/places') return html(listPage({ path: '/places/', h1: 'Every place in Easton, PA, A–Z', crumb: 'All places', list: data.places,
    title: 'Every place in Easton, PA: restaurants, shops & things to do · Little Apple Easton', lede: 'Every restaurant, shop, service and landmark in Little Apple Easton, from downtown to the West Ward, College Hill and the South Side.' }));
  const t = path.match(/^\/([a-z-]+)$/);
  if (t && TOPICS[t[1]]) { const x = TOPICS[t[1]]; return html(listPage({ path: `/${t[1]}/`, h1: x.h1, lede: x.lede, crumb: x.short, list: data.places.filter(x.has), title: `${x.h1} · Little Apple Easton` })); }
  const n = path.match(/^\/neighborhoods\/([a-z-]+)$/);
  if (n && SLUG_AREA[n[1]]) { const a = SLUG_AREA[n[1]], name = AREAS[a];
    return html(listPage({ path: `/neighborhoods/${n[1]}/`, h1: `${name} Easton, PA: places to eat, shop & visit`, crumb: name, list: data.places.filter(p => (p.area || 'downtown') === a),
      title: `${name} Easton, PA: restaurants, shops & things to do · Little Apple Easton`, lede: `Restaurants, shops, services and places to visit in ${name} Easton, Pennsylvania, with hours and directions.` })); }
  const pm = path.match(/^\/places\/([a-z0-9-]+)$/);
  if (pm && data.P[pm[1]]) return html(placePage(data.P[pm[1]], data, now));
  if (pm && data.mv[pm[1]] && data.P[data.mv[pm[1]]]) return Response.redirect(`${url.origin}/places/${data.mv[pm[1]]}/`, 301);
  return html(page({ title: 'Not found · Little Apple Easton', desc: 'That page isn’t here.', path, body: '<section class="card"><h1>That page isn’t here</h1><p>It may have moved. Try one of these:</p></section>' }).replace('<link rel="canonical"', '<meta name="robots" content="noindex"><link rel="canonical"'), 404);
};

export const config = { path: ['/sitemap.xml', '/events', '/events/', '/places', '/places/', '/places/*', '/eat', '/eat/', '/shop', '/shop/', '/services', '/services/', '/things-to-do', '/things-to-do/', '/market', '/market/', '/neighborhoods/*'] };
