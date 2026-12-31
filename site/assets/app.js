// Little Apple Easton app. Reads everything from /data/*.json; no build step.
(function () {
  'use strict';

  const TZ = 'America/New_York';
  const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const CENTRE = [40.6912, -75.2091];
  // each kind of place glows its own color on plaques and map pins
  const TYPES = {
    landmark: { label: 'Landmarks', glow: 'yellow', pin: '#FFE7A0' },
    food: { label: 'Food & drink', glow: 'pink', pin: '#D93A30' },
    shop: { label: 'Shops', glow: 'yellow', pin: '#FFC93C' },
    creative: { label: 'Creative', glow: 'teal', pin: '#3FE0CF' },
    outdoors: { label: 'Outdoors', glow: 'teal', pin: '#7FF5E6' },
    service: { label: 'Services', glow: 'teal', pin: '#9FB4FF' },
    pro: { label: 'Independent services', glow: 'pink', pin: '#F49AC1' }
  };
  const TABS = { today: 'Today', events: 'Events', map: 'Map', directory: 'Town', guides: 'Day/Night', games: 'Games' };

  const S = { tab: 'today', evCat: 'all', seg: 'businesses', dirCat: 'all', area: 'all', q: '', mapCat: 'all', sel: null, route: null, guide: null, pick: false };
  let places = [], P = {}, events = [], artists = [], guides = [], G = {}, occurrences = [], later = [];
  const findOcc = key => occurrences.find(x => x.key === key) || later.find(x => x.key === key);
  let saved = new Set();
  try { saved = new Set(JSON.parse(localStorage.getItem('confluence-plan') || '[]')); } catch (e) {}
  const persist = () => { try { localStorage.setItem('confluence-plan', JSON.stringify([...saved])); } catch (e) {} };
  // your own stops: a business on My Plan at a day and time you pick ({ id, place, ymd, hm })
  let stops = [];
  try { stops = JSON.parse(localStorage.getItem('littleapple-stops') || '[]').filter(x => x && x.place && x.ymd && x.hm); } catch (e) {}
  const persistStops = () => { try { localStorage.setItem('littleapple-stops', JSON.stringify(stops)); } catch (e) {} };
  // New Year's Eve plans and other event-tab offers saved to My plan (offer ids)
  let planOffers = new Set();
  try { planOffers = new Set(JSON.parse(localStorage.getItem('littleapple-offerplan') || '[]')); } catch (e) {}
  const persistOffers = () => { try { localStorage.setItem('littleapple-offerplan', JSON.stringify([...planOffers])); } catch (e) {} };

  /* ---------- time in Easton ---------- */
  function eastonNow() {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
      timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short'
    }).formatToParts(new Date()).map(p => [p.type, p.value]));
    return {
      ymd: `${parts.year}-${parts.month}-${parts.day}`,
      dow: DAY_NAMES.indexOf(parts.weekday),
      min: Number(parts.hour) * 60 + Number(parts.minute)
    };
  }
  const NOW = eastonNow();
  // set minutes in Easton time ("2027-01-01 02:00"): past() is true from that minute on, by the phone's own clock
  const nowAt = () => { const n = eastonNow(); return `${n.ymd} ${String(Math.floor(n.min / 60)).padStart(2, '0')}:${String(n.min % 60).padStart(2, '0')}`; };
  const past = at => !!at && nowAt() >= String(at).replace('T', ' ');
  // the night New Year's comes down (2am) and Chalkborg's takeover goes up (noon); the contest frames stay until the 6pm pick
  const NYE_OFF = '2027-01-01 02:00', CONTEST_END = '2027-01-01 18:00';
  const MAKERS = `<footer class="dms-foot">
  <div class="dms-card">
    <img class="dms-art" src="/img/martha-mancha.png" alt="Martha painting, with Mancha holding a paintbrush in her mouth" width="472" height="560" loading="lazy">
    <p class="dms-like">Like this app?</p>
    <p class="dms-line">I make things like this: apps, websites, brands, murals and menus, by hand, in Easton.</p>
    <a class="dms-hire" href="https://www.darkmarthastewart.com/?from=littleapple" target="_blank" rel="noopener">Work with Dark Martha Stewart →</a>
  </div>
  <nav class="dms-links" aria-label="More from Dark Martha Stewart">
    <span class="dms-more">More from Dark Martha Stewart</span>
    <a href="https://www.darkmarthastewart.com/?from=littleapple" target="_blank" rel="noopener">The studio</a>
    <a href="https://marthathinkstoomuch.com/?from=littleapple" target="_blank" rel="noopener">Martha Thinks Too Much</a>
    <a href="https://marthathinkstoomuch.com/martha/?from=littleapple" target="_blank" rel="noopener">Martha, the study app</a>
    <a href="https://marthathinkstoomuch.com/cafe/?from=littleapple" target="_blank" rel="noopener">Café Marta</a>
    <a href="https://www.eastonsupperclub.com/?from=littleapple" target="_blank" rel="noopener">Easton Supper Club</a>
    <a href="https://www.instagram.com/darkmarthastewart/" target="_blank" rel="noopener">@darkmarthastewart</a>
  </nav>
  <p class="dms-made">Made in Easton by Dark Martha Stewart</p>
</footer>`;
  const ymdDate = ymd => { const [y, m, d] = ymd.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
  const addDays = (ymd, n) => { const d = ymdDate(ymd); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const dowOf = ymd => ymdDate(ymd).getUTCDay();
  function dayLabel(ymd) {
    const d = ymdDate(ymd), base = `${DAY_NAMES[d.getUTCDay()]} ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
    if (ymd === NOW.ymd) return 'Today · ' + base;
    if (ymd === addDays(NOW.ymd, 1)) return 'Tomorrow · ' + base;
    return base;
  }
  const toMin = hm => { const [h, m] = hm.split(':').map(Number); return h * 60 + (m || 0); };
  function fmt(hm) {
    if (hm == null || hm === '') return 'All day';
    const v = typeof hm === 'number' ? hm : toMin(hm);
    let h = Math.floor(v / 60) % 24; const m = v % 60, ap = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return m ? `${h}:${String(m).padStart(2, '0')} ${ap}` : `${h} ${ap}`;
  }

  // everything on My Plan, events and your own stops together, in time order (past days drop off)
  function planItems() {
    const ev = occurrences.concat(later).filter(o => saved.has(o.key)).map(o => ({ o, ymd: o.ymd, t: o.start ? toMin(o.start) : -1 }));
    const st = stops.filter(x => P[x.place] && x.ymd >= NOW.ymd).map(x => ({ s: x, ymd: x.ymd, t: toMin(x.hm) }));
    const of = OFFERS.filter(o => planOffers.has(o.id) && o.date && o.date >= NOW.ymd).map(o => ({ f: o, ymd: o.date, t: o.from ? toMin(o.from) : -1 }));
    return ev.concat(st, of).sort((a, b) => a.ymd < b.ymd ? -1 : a.ymd > b.ymd ? 1 : a.t - b.t);
  }
  const planRow = it => it.o ? evRow(it.o) : it.f ? offerRow(it.f) : stopRow(it.s);
  function offerRow(o) {
    return `<button class="row" type="button" data-tab="offers" data-camp="${esc(o.campaign)}">
      <div class="time glow-red">${fmt(o.from).replace(' ', '&nbsp;')}</div>
      <div style="min-width:0"><div class="row-title">${esc(o.title)}</div><div class="row-sub">${esc(o.place && P[o.place] ? P[o.place].name : o.name || '')}</div></div>
      <div class="row-end"><span class="tag glow-lime">${esc(T('Saved'))}</span></div></button>`;
  }
  function stopRow(x) {
    const p = P[x.place], bt = x.bite && bites.find(b => b.id === x.bite);
    if (bt) return `<button class="row" type="button" data-bite="${esc(bt.id)}">
      <div class="time glow-red">${fmt(x.hm).replace(' ', '&nbsp;')}</div>
      <div style="min-width:0"><div class="row-title">${esc(p.name)}</div><div class="row-sub">${esc(T(biteKind(bt)))} · ${esc(bt.offer)}</div></div>
      <div class="row-end"><span class="tag glow-lime">${esc(T('Saved'))}</span></div></button>`;
    return `<button class="row" type="button" data-place="${esc(p.id)}">
      <div class="time glow-red">${fmt(x.hm).replace(' ', '&nbsp;')}</div>
      <div style="min-width:0"><div class="row-title">${esc(p.name)}</div><div class="row-sub">${esc(p.sub || '')} · ${esc(T('Your stop'))}</div></div>
      <div class="row-end"><span class="tag glow-lime">${esc(T('Saved'))}</span></div></button>`;
  }

  /* ---------- hours ---------- */
  // hours.dates holds one-off days ({"2026-12-24": "09:00-15:00", "2026-12-25": "closed"}): holiday hours win over
  // the weekly ones on that date
  function rangesFor(p, dow, ymd) {
    if (!p.hours) return null;
    const s = (ymd && p.hours.dates && p.hours.dates[ymd]) ?? p.hours[DAYS[dow]] ?? p.hours.default;
    if (s == null) return null; // a day nobody has told us about: no OPEN or CLOSED sign, rather than a wrong one
    if (!s || s === 'closed') return [];
    const own = s.split(',').map(r => { const [a, b] = r.trim().split('-'); let o = toMin(a), c = toMin(b); if (c <= o) c += 1440; return [o, c]; });
    // a vendor inside the Public Market can't be open while the market's doors are shut on a holiday
    const mkt = p.inMarket && ymd && P.market && P.market.hours && P.market.hours.dates && P.market.hours.dates[ymd] ? rangesFor(P.market, dow, ymd) : null;
    if (!mkt) return own;
    return own.flatMap(([o, c]) => mkt.map(([mo, mc]) => [Math.max(o, mo), Math.min(c, mc)])).filter(([o, c]) => c > o);
  }
  // holidays: Small Bites take the day off and every "open" gets a nudge to check holiday hours (most places post their own)
  const HOLIDAYS = ['2026-12-24', '2026-12-25'];
  const isHoliday = () => HOLIDAYS.includes(NOW.ymd);
  const HOL = ' · check holiday hours';
  function openState(p) {
    const o = openStateRaw(p);
    // a place whose own hours for the day are on file (Public Market, Belleville) has its holiday hours confirmed: no nudge
    const known = p.hours && p.hours.dates && p.hours.dates[NOW.ymd] != null && !p.inMarket;
    return o && isHoliday() && !known && (o.open || /^Opens /.test(o.txt)) ? { ...o, txt: o.txt + HOL, hol: true } : o;
  }
  function openStateRaw(p) {
    const today = rangesFor(p, NOW.dow, NOW.ymd);
    if (today === null) return null;
    const yest = rangesFor(p, (NOW.dow + 6) % 7, addDays(NOW.ymd, -1)) || [];
    for (const [, c] of yest) if (c > 1440 && NOW.min < c - 1440) return { open: true, txt: 'Open till ' + fmt(c - 1440) };
    for (const [o, c] of today) if (NOW.min >= o && NOW.min < c) return { open: true, txt: 'Open till ' + fmt(c) };
    const next = today.find(([o]) => o > NOW.min);
    if (next) return { open: false, txt: 'Opens ' + fmt(next[0]) };
    return { open: false, txt: today.length ? 'Closed for the day' : 'Closed today' };
  }
  // when a closed spot opens next: "5 PM" (later today), "Tomorrow · 4 PM", or "Tue 5 PM"
  function nextOpenWhen(p) {
    for (let d = 0; d < 8; d++) {
      const hit = (rangesFor(p, (NOW.dow + d) % 7, addDays(NOW.ymd, d)) || []).find(([o]) => d > 0 || o > NOW.min);
      if (hit) return d === 0 ? fmt(hit[0]) : d === 1 ? 'Tomorrow · ' + fmt(hit[0]) : `${DAY_NAMES[(NOW.dow + d) % 7]} ${fmt(hit[0])}`;
    }
    return '';
  }
  // the sign on takeover and business-of-the-week cards: OPEN when open, otherwise when they open next
  const spotSign = (p, o) => {
    if (!o) return '';
    if (o.open) return '<span class="open-sign">OPEN</span>' + (o.hol ? `<span class="hol-note hol-card">${esc(T('Check holiday hours'))}</span>` : '');
    const w = nextOpenWhen(p);
    return w ? `<span class="closed-sign opens-sign"><small>${esc(T('Opens').toUpperCase())}</small>${esc(T(w).toUpperCase())}</span>` : '<span class="closed-sign">CLOSED</span>';
  };
  // "Up late": open past 11 PM today. A neon sign in one of five colors, picked by the place's id so it stays the same
  const LATE_COLORS = 5;
  function upLate(p) {
    const r = rangesFor(p, NOW.dow, NOW.ymd);
    return !!(r && r.some(([, c]) => c > 23 * 60));
  }
  const lateSign = p => {
    if (!upLate(p)) return '';
    let h = 0; for (const ch of p.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return `<span class="late-sign late-${h % LATE_COLORS}">${esc(T('Up late').toUpperCase())}</span>`;
  };
  // this week's takeover for a place (takeovers.json businesses), so its specials and events can wear its brand
  const tkOf = id => (id && TO.businesses && TO.businesses.find(b => b.place === id)) || null;
  const tkStyle = tk => ` style="--bc:${esc(tk.color || '#B3262A')}"`;
  function hoursText(p) {
    if (!p.hours) return '';
    const order = [1, 2, 3, 4, 5, 6, 0], lines = [];
    const label = d => { const r = rangesFor(p, d); if (r == null) return T('Not listed yet'); return r.length ? r.map(([o, c]) => `${fmt(o)}–${fmt(c)}`).join(', ') : 'Closed'; };
    let start = order[0], prev = label(start);
    for (let i = 1; i <= order.length; i++) {
      const cur = i < order.length ? label(order[i]) : null;
      if (cur !== prev) {
        const end = order[i - 1];
        lines.push(`${DAY_NAMES[start]}${end !== start ? '–' + DAY_NAMES[end] : ''}: ${prev}`);
        start = order[i]; prev = cur;
      }
    }
    // holiday hours in the next two weeks, under the usual ones
    const soon = [...new Set([...Object.keys(p.hours.dates || {}), ...Object.keys(p.inMarket && P.market && P.market.hours && P.market.hours.dates || {})])].filter(d => d >= NOW.ymd && d <= addDays(NOW.ymd, 14)).sort();
    if (soon.length) lines.push(`<b>${esc(T('Holiday hours'))}</b>`, ...soon.map(d => { const r = rangesFor(p, dowOf(d), d); return `${esc(dayLabel(d))}: ${!r ? esc(T('Not listed yet')) : r.length ? r.map(([o, c]) => `${fmt(o)}–${fmt(c)}`).join(', ') : T('Closed')}`; }));
    return lines.join('<br>');
  }

  /* ---------- events ---------- */
  // The same event can be on several calendars under slightly different names ("Easton Farmers' Market" and
  // "Saturday Farmers Market", "Acoustic Kitchen" and "Acoustic Kitchen at the Public Market"). Two listings on the
  // same day are one event when their times are within an hour (or one has no time) and either their names match,
  // or they're at the same place and share a word. The first one wins: our own list, then the
  // downtown calendars, then Discover Lehigh Valley (the order they arrive in).
  const STOP = new Set(['the', 'a', 'an', 'at', 'and', 'with', 'in', 'of', 'for', 'on', 'to', 'by', 'easton', 'pa', 'downtown', 's']);
  const evWords = t => String(t || '').toLowerCase().replace(/[’']/g, '').replace(/\(.*?\)/g, ' ').split(/[^a-z0-9]+/).filter(w => w.length > 1 && !STOP.has(w));
  function sameEvent(a, b) {
    if (a.start && b.start && Math.abs(toMin(a.start) - toMin(b.start)) > 60) return false;
    if (a.place && b.place && a.place !== b.place) return false;
    const x = evWords(a.title), y = evWords(b.title), cx = x.join(''), cy = y.join('');
    if (!cx || !cy) return false;
    if (cx === cy) return true;
    if (a.civic || b.civic || (a.source && a.source === b.source)) return false; // one calendar doesn't list a thing twice // "City Council Meeting" and "City Council Committee Meeting" are two meetings
    const [short, long] = cx.length <= cy.length ? [cx, cy] : [cy, cx];
    if (short.length >= 10 && long.includes(short)) return true;
    if (short.length >= 6 && long.startsWith(short) && a.start && a.start === b.start) return true; // "Swan Lake" and "Swan Lake by the United European Ballet…", same start
    const ys = new Set(y), both = x.filter(w => ys.has(w)).length, union = new Set([...x, ...y]).size;
    if (both / union >= 0.6) return true;
    return !!(a.place && a.place === b.place && both >= 1); // "Final Market" and "Easton Farmers' Market", both at the market that morning
  }
  // one-time and special events after the two-week list, for about three months. Weekly and daily runs stay out.
  function laterEvents() {
    const cut = addDays(NOW.ymd, 14), all = expandEvents(90).filter(o => o.ymd >= cut && !o.repeat && !o.civic);
    const seen = {};
    for (const o of all) { const t = o.title.toLowerCase().trim(); (seen[t] = seen[t] || []).push(o.ymd); }
    const often = t => seen[t].some((d, i) => i && (ymdDate(d) - ymdDate(seen[t][i - 1])) / 864e5 <= 8);
    return all.filter(o => !often(o.title.toLowerCase().trim()));
  }
  function expandEvents(days) {
    const out = [];
    for (let i = 0; i < days; i++) {
      const day = [];
      const ymd = addDays(NOW.ymd, i), dow = dowOf(ymd), month = Number(ymd.slice(5, 7));
      for (const ev of events) {
        let hit = false;
        if (ev.repeat) {
          const r = ev.repeat;
          hit = r.weekdays.includes(DAYS[dow]) && (!r.months || r.months.includes(month)) &&
            (!r.from || ymd >= r.from) && (!r.until || ymd <= r.until);
        } else if (Array.isArray(ev.dates) && ev.dates.length) hit = ev.dates.includes(ymd); // an event on a few set dates
        else if (ev.date) hit = ev.date === ymd;
        else if (typeof ev.inDays === 'number') hit = ev.inDays === i;
        if (!hit) continue;
        const start = ev.repeat ? ev.repeat.start : ev.start, end = ev.repeat ? ev.repeat.end : ev.end;
        if (i === 0 && end && toMin(end) <= NOW.min) continue; // already over today
        const o = { ...ev, key: `${ev.id}@${ymd}`, ymd, start, end };
        const twin = day.find(d => sameEvent(d, o));
        if (twin) { if (window.LAE_DEBUG) console.debug('same event', ymd, twin.title, '<=', o.title, o.source || ''); continue; } // already listed from another calendar
        day.push(o);
      }
      out.push(...day);
    }
    return out.sort((a, b) => (a.ymd + (a.start || '00:00')).localeCompare(b.ymd + (b.start || '00:00')));
  }

  /* ---------- sun, sky and weather ---------- */
  const LAT = 40.6912, LNG = -75.2091;
  // minutes between UTC and Easton right now (-240 in summer, -300 in winter)
  const TZ_OFFSET = (() => { const d = new Date(); let o = NOW.min - (d.getUTCHours() * 60 + d.getUTCMinutes()); if (o > 720) o -= 1440; if (o < -720) o += 1440; return o; })();
  // NOAA's sunrise equation, good to a minute or two. Returns Easton minutes after midnight.
  function sunTimes(ymd) {
    const d = ymdDate(ymd), n = Math.floor((d - Date.UTC(d.getUTCFullYear(), 0, 1)) / 864e5) + 1, g = 2 * Math.PI / 365 * (n - 1);
    const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
    const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
    const lat = LAT * Math.PI / 180;
    const ha = Math.acos(Math.cos(90.833 * Math.PI / 180) / (Math.cos(lat) * Math.cos(decl)) - Math.tan(lat) * Math.tan(decl)) * 180 / Math.PI;
    return { rise: Math.round(720 - 4 * (LNG + ha) - eq + TZ_OFFSET), set: Math.round(720 - 4 * (LNG - ha) - eq + TZ_OFFSET) };
  }
  const sun = sunTimes(NOW.ymd);
  const PHASES = { dawn: 'Dawn', day: 'Daylight', golden: 'Golden hour', blue: 'Blue hour', night: 'Night' };
  const PHASE_BG = { dawn: '#3A2A2C', day: '#5A3B30', golden: '#4A2A22', blue: '#1E1820', night: '#211714' };
  // the signs are off by day, warm up before sunset, burn after dark and fade at dawn
  function phaseAt(min) {
    if (min >= sun.rise - 40 && min < sun.rise + 50) return 'dawn';
    if (min >= sun.rise + 50 && min < sun.set - 75) return 'day';
    if (min >= sun.set - 75 && min < sun.set + 10) return 'golden';
    if (min >= sun.set + 10 && min < sun.set + 55) return 'blue';
    return 'night';
  }
  function applyPhase() {
    const p = phaseAt(eastonNow().min);
    document.documentElement.dataset.phase = p;
    const meta = document.querySelector('meta[name="theme-color"]'); if (meta) meta.content = PHASE_BG[p];
    return p;
  }

  let weather = null;
  // The National Weather Service: free for any use, no key. First find Easton's forecast office grid (kept for a day), then read it.
  const getNWS = url => fetch(url).then(r => r.ok ? r.json() : Promise.reject(r.status));
  function nwsGrid() {
    try { const c = JSON.parse(localStorage.getItem('confluence-nws') || 'null'); if (c && Date.now() - c.at < 864e5) return Promise.resolve(c); } catch (e) {}
    return getNWS(`https://api.weather.gov/points/${LAT},${LNG}`).then(d => {
      const c = { at: Date.now(), daily: d.properties.forecast, hourly: d.properties.forecastHourly };
      try { localStorage.setItem('confluence-nws', JSON.stringify(c)); } catch (e) {}
      return c;
    });
  }
  function loadWeather() {
    nwsGrid().then(g => Promise.all([getNWS(g.hourly), getNWS(g.daily)])).then(([h, d]) => {
      const now = h.properties.periods[0], periods = d.properties.periods;
      const day = periods.find(p => p.isDaytime), night = periods.find(p => !p.isDaytime);
      weather = { temp: now.temperature, cond: now.shortForecast, rain: now.probabilityOfPrecipitation ? now.probabilityOfPrecipitation.value : null,
        hi: day ? day.temperature : null, lo: night ? night.temperature : null };
      refreshSky();
    }).catch(() => {});
  }
  function refreshSky() { const el = $('#skybox'); if (el) el.outerHTML = skyBox(); }

  // the sky over the Forks: weather on the left, the sun's arc from sunrise to sunset on the right
  function skyBox() {
    const p = document.documentElement.dataset.phase || 'night', m = eastonNow().min;
    const color = { dawn: 'pink', day: 'yellow', golden: 'yellow', blue: 'teal', night: 'pink' }[p];
    const up = m >= sun.rise && m <= sun.set, t = up ? (m - sun.rise) / (sun.set - sun.rise) : 0;
    const x = (10 + 130 * t).toFixed(1), y = (70 - 232 * t * (1 - t)).toFixed(1);
    const body = up ? `<circle cx="${x}" cy="${y}" r="8" fill="#FFE7A0" style="filter:drop-shadow(0 0 6px #FF9F1A)"/>`
      : `<path d="M82 20 a13 13 0 1 0 13 17 a10 10 0 0 1 -13 -17 Z" fill="#F4E2CE" style="filter:drop-shadow(0 0 5px #9FB4FF)"/>`;
    const next = up ? `Sunset at ${fmt(sun.set)}` : m < sun.rise ? `Sun's up at ${fmt(sun.rise)}` : `Sun's up tomorrow at ${fmt(sunTimes(addDays(NOW.ymd, 1)).rise)}`;
    const more = [weather && weather.hi != null ? `High ${weather.hi}°` : '', weather && weather.lo != null ? `low ${weather.lo}°` : '', weather && weather.rain != null ? `${weather.rain}% chance of rain` : ''].filter(Boolean).join(' · ');
    const w = weather ? `<div class="temp">${weather.temp}°</div><div class="cond">${esc(weather.cond)}</div>${more ? `<div class="more">${more}</div>` : ''}`
      : `<div class="more" style="margin-top:6px">${esc(next)}</div>`;
    return `<section class="skybox enamel" id="skybox" aria-label="Sky and weather over Easton">
      <div style="min-width:0"><div class="phase glow-${color}">${wear(PHASES[p], 6)}</div>${w}
        ${weather ? `<div class="credit">Weather from the <a href="https://www.weather.gov/" target="_blank" rel="noopener">National Weather Service</a></div>` : ''}</div>
      <div><svg viewBox="0 0 150 80" role="img" aria-label="${esc(next)}"><path d="M10 70 Q75 -46 140 70" fill="none" stroke="var(--dead)" stroke-width="2" stroke-dasharray="3 5"/>
        <line x1="0" y1="70" x2="150" y2="70" stroke="var(--line)" stroke-width="2"/>${body}</svg>
        <div class="times"><span>↑ ${fmt(sun.rise)}</span><span>↓ ${fmt(sun.set)}</span></div>
        ${weather ? `<div class="sundown">${esc(next)}</div>` : ''}</div>
    </section>`;
  }

  /* ---------- the rivers, live ----------
     The Delaware at Easton and the Lehigh at Glendon, from /api/rivers (netlify/functions/rivers.mjs). */
  let rivers = null;
  function loadRivers() {
    fetch('/api/rivers').then(r => r.ok ? r.json() : null).then(j => {
      if (j && Array.isArray(j.rivers) && j.rivers.length) { rivers = j.rivers; const el = $('#rivers'); if (el) el.outerHTML = riversBox(); }
    }).catch(() => {});
  }
  function riverSpark(pts) {
    if (!pts || pts.length < 2) return '';
    const lo = Math.min(...pts), hi = Math.max(...pts), span = Math.max(hi - lo, 0.4), mid = (hi + lo) / 2;
    const y = v => (14 - (v - mid) / span * 20).toFixed(1), x = i => (2 + i * 96 / (pts.length - 1)).toFixed(1);
    const line = pts.map((v, i) => `${x(i)},${y(v)}`).join(' ');
    return `<svg class="rv-spark" viewBox="0 0 100 28" role="img" aria-label="The level over the last two days"><polyline points="${line}" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/><circle cx="${x(pts.length - 1)}" cy="${y(pts[pts.length - 1])}" r="3"/></svg>`;
  }
  const FLOOD_WORDS = { action: 'Near flood stage', minor: 'Minor flooding', moderate: 'Moderate flooding', major: 'Major flooding' };
  function riversBox() {
    if (!rivers) return '<section id="rivers" hidden></section>';
    const arrow = { rising: '↗', falling: '↘', steady: '→' };
    return `<section class="rivers enamel" id="rivers" aria-label="The rivers right now">
      <div class="rv-head"><span class="rv-title">The rivers</span><span class="rv-sub">where they meet, right now</span></div>
      <div class="rv-grid">${rivers.map(r => {
        const alert = FLOOD_WORDS[r.floodCategory];
        const below = r.floodStage != null ? r.floodStage - r.stage : null;
        return `<div class="rv${alert ? ' rv-alert' : ''}">
          <div class="rv-name">${esc(r.name)} <small>${esc(r.where)}</small></div>
          <div class="rv-num">${r.stage.toFixed(1)}<small> ft</small></div>
          <div class="rv-trend">${r.trend ? `${arrow[r.trend]} ${esc(r.trend)}` : ''}</div>
          ${riverSpark(r.spark)}
          <div class="rv-note">${alert ? esc(alert) : below != null ? `${Math.round(below)} ft below flood stage` : ''}${r.flow ? ` · ${r.flow.toLocaleString('en-US')} cubic ft a second` : ''}</div>
        </div>`; }).join('')}</div>
      <div class="credit">Live from the river gauges, via <a href="${esc(rivers[0].page)}" target="_blank" rel="noopener">NOAA</a> and the USGS. The line is the last two days.</div>
    </section>`;
  }

  /* ---------- postcards ----------
     Turns a plan (My plan, or a Day & Night guide) into a postcard image to text a friend. Drawn on a canvas from the
     app's own pieces: the brick, the sign, a stamp and a postmark. */
  let postcard = null;
  // the part of a logo that has ink in it: skips clear and near-white margins (falls back to the whole image)
  const logoBox = img => {
    const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
    try {
      const k = Math.min(1, 400 / Math.max(w, h)), cw = Math.max(1, Math.round(w * k)), ch = Math.max(1, Math.round(h * k));
      const c = document.createElement('canvas'); c.width = cw; c.height = ch; const g = c.getContext('2d');
      g.drawImage(img, 0, 0, cw, ch); const d = g.getImageData(0, 0, cw, ch).data;
      let x0 = cw, y0 = ch, x1 = -1, y1 = -1;
      for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
        const i = (y * cw + x) * 4;
        if (d[i + 3] > 24 && !(d[i] > 238 && d[i + 1] > 238 && d[i + 2] > 238)) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      }
      if (x1 < 0) return [0, 0, w, h];
      const m = 2; x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(cw - 1, x1 + m); y1 = Math.min(ch - 1, y1 + m);
      return [x0 / k, y0 / k, (x1 - x0 + 1) / k, (y1 - y0 + 1) / k];
    } catch (e) { return [0, 0, w, h]; }
  };
  const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
  // Aerin's postcard (site/img/postcard.jpg): the brick and the sign on the left, a stamp and an empty postmark on the
  // right. The app writes the date into the postmark and the plan on the message side.
  async function drawPostcard(spec) {
    await Promise.all(['900 40px Grandstander', '40px "Covered By Your Grace"'].map(f => document.fonts && document.fonts.load ? document.fonts.load(f) : null));
    const card = await loadImg('/img/postcard.jpg');
    const W = card.width, H = card.height, c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    g.drawImage(card, 0, 0);
    const font = (f, px) => f.replace('%s', px);
    const HEAD = '900 %spx Grandstander, sans-serif', HAND = '%spx "Covered By Your Grace", cursive';
    // the picture side: the same words as before, around the sign on the brick
    g.save(); g.textAlign = 'center'; g.fillStyle = '#F4E2CE'; g.shadowColor = 'rgba(0,0,0,.85)'; g.shadowBlur = 12;
    g.font = font(HAND, 74); g.fillText(T('Greetings from'), 394, 290);
    g.font = font(HEAD, 30); g.fillText(T('D O W N T O W N   E A S T O N ,   P A'), 394, 680);
    g.globalAlpha = .85; g.font = font(HEAD, 24); g.fillText('littleappleeaston.com', 394, 935);
    g.restore();
    // the postmark: town, date and year, inked into the empty circle
    const mx = 1214, my = 206;
    g.save(); g.translate(mx, my); g.rotate(-0.08); g.textAlign = 'center'; g.fillStyle = 'rgba(48,34,24,.72)';
    g.font = font(HEAD, 17); g.fillText('EASTON PA', 0, -24);
    g.font = font(HEAD, 30); g.fillText(T(spec.stampDate), 0, 10);
    g.font = font(HEAD, 17); g.fillText(spec.stampYear, 0, 36);
    g.restore();
    // the message side, in the app's hand
    const X = 830, R = 1460;
    const fit = (text, maxW) => { let t = text; while (g.measureText(t).width > maxW && t.length > 4) t = t.slice(0, -2); return t === text ? t : t.trimEnd() + '…'; };
    g.textAlign = 'left'; g.fillStyle = '#2A1A10'; g.font = font(HAND, 54);
    g.fillText(fit(T(spec.title), R - X), X, 410);
    const shown = spec.stops.slice(0, 6), step = shown.length > 5 ? 70 : 78;
    shown.forEach((st, i) => {
      const y = 495 + i * step;
      g.fillStyle = '#941818'; g.font = font(HEAD, 24); g.fillText(T(st.when), X, y);
      g.fillStyle = '#2A1A10'; g.font = font(HAND, 38); g.fillText(fit(st.what, R - 1000), 1000, y + 2);
      if (st.where) { g.fillStyle = '#7A5A3A'; g.font = font(HEAD, 16); g.fillText(fit(st.where.toUpperCase(), R - 1002), 1002, y + 26); }
    });
    if (spec.stops.length > shown.length) { g.fillStyle = '#7A5A3A'; g.font = font(HAND, 32); g.fillText(`…and ${spec.stops.length - shown.length} more`, 1000, 495 + shown.length * step); }
    g.save(); g.translate(1150, 950); g.rotate(-0.05); g.fillStyle = '#941818'; g.font = font(HAND, 54); g.textAlign = 'center'; g.fillText(T(spec.signoff || 'See you downtown.'), 0, 0); g.restore();
    return c;
  }
  const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  function planPostcardSpec() {
    const mine = planItems();
    if (!mine.length) return null;
    const days = [...new Set(mine.map(o => o.ymd))], first = ymdDate(days[0]), multi = days.length > 1;
    const title = multi ? `${MONTHS[first.getUTCMonth()]} ${first.getUTCDate()} to ${(d => `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`)(ymdDate(days[days.length - 1]))}`
      : `${DAY_NAMES[first.getUTCDay()]}, ${MONTHS[first.getUTCMonth()]} ${first.getUTCDate()}`;
    return { id: 'plan', title, stampDate: `${MONTHS[first.getUTCMonth()].toUpperCase()} ${first.getUTCDate()}`, stampYear: String(first.getUTCFullYear()),
      stops: mine.map(it => { const when = (multi ? SHORT_DAYS[ymdDate(it.ymd).getUTCDay()] + ' ' : '');
        if (it.s) return { when: when + fmt(it.s.hm), what: P[it.s.place].name, where: P[it.s.place].sub || '' };
        if (it.f) return { when: when + fmt(it.f.from), what: it.f.title, where: it.f.place && P[it.f.place] ? P[it.f.place].name : it.f.name || '' };
        const o = it.o; return { when: when + fmt(o.start), what: o.title, where: P[o.place] ? P[o.place].name : (o.where || '') }; }) };
  }
  function guidePostcardSpec(id) {
    const gd = G[id]; if (!gd) return null;
    const d = ymdDate(NOW.ymd);
    return { id, title: gd.title, stampDate: `${MONTHS[d.getUTCMonth()].toUpperCase()} ${d.getUTCDate()}`, stampYear: String(d.getUTCFullYear()),
      stops: gd.stops.filter(st => P[st.place]).map(st => ({ when: fmt(st.at), what: P[st.place].name, where: '' })) };
  }
  // "Send Easton home" on Today: the postcard and a Polaroid pinned side by side, each one tap from making your own
  function keepsakesBlock() {
    const hasPlan = planItems().length > 0;
    return `<div class="sec">Send Easton home</div>
      <section class="keepsakes">
        <div class="ks">
          <div class="ks-pile ks-pile-pc"><img class="ks-back" src="/img/postcard-day.jpg" alt="A Little Apple postcard with a day of plans on the back" loading="lazy" width="900" height="600">
          <div class="ks-card"><img class="ks-postcard" src="/img/postcard-small.jpg" alt="A Little Apple Easton postcard" loading="lazy" width="900" height="600"><span class="ks-note" translate="no">${esc(T('you + me'))}<br>📍Easton</span></div></div>
          <b>Postcards</b><p>${esc(T('Skip the boring text invite. Plan the day and send it as a digital postcard.'))}</p>
          <button class="tube-btn" type="button" data-ks="postcard">Make a postcard</button>
        </div>
        <div class="ks">
          <div class="ks-pile ks-pile-pol">
            <img class="ks-back ks-l" src="/img/polaroid/sample-patricia.jpg" alt="A Polaroid in Patricia Porter's frame" loading="lazy" width="560" height="681">
            <img class="ks-back ks-r" src="/img/polaroid/sample-dms.jpg" alt="A Polaroid in Dark Martha Stewart's frame" loading="lazy" width="560" height="672">
            <img class="ks-polaroid" src="/img/polaroid/sample.png" alt="A Polaroid selfie made with Little Apple Easton" loading="lazy" width="560" height="697">
          </div>
          <b>Polaroids</b><p>${esc(T("Instafamous! Document your day or night in the Little Apple and share your adventures with your people. After all… it's a great day."))}</p>
          <button class="tube-btn" type="button" data-ks="polaroid">Make a Polaroid</button>
        </div>
      </section>`;
  }
  /* ---------- the comment box: fill out a comment card, drop it in, and it really is headed to management: it's sent as
     a Netlify form ("comment"), saved for /admin/ and emailed along with the other forms. You get a brass token for your
     trouble, and a little love from Easton. A card that can't be sent (no signal) waits on the phone and goes next time.
     ---------- */
  const CB_KEY = 'littleapple-tokens';
  const CB_OUT = 'littleapple-outbox';
  const outbox = () => { try { return JSON.parse(localStorage.getItem(CB_OUT) || '[]'); } catch (e) { return []; } };
  const sendCard = card => fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ 'form-name': 'comment', 'bot-field': '', ...card }).toString() }).then(r => { if (!r.ok) throw new Error(r.status); });
  function flushOutbox() {
    const q = outbox(); if (!q.length || !navigator.onLine) return;
    try { localStorage.setItem(CB_OUT, '[]'); } catch (e) {}
    q.forEach(c => sendCard(c).catch(() => { const r = outbox(); r.push(c); try { localStorage.setItem(CB_OUT, JSON.stringify(r.slice(-20))); } catch (e) {} }));
  }
  setTimeout(flushOutbox, 4000);
  const tokenCount = () => { try { return +localStorage.getItem(CB_KEY) || 0; } catch (e) { return 0; } };
  const LOVES = ['Easton loves you.', 'Centre Square saved you a spot.', 'You make downtown better just by showing up.',
    'Both rivers agree: you’re the best part of the confluence.', 'You belong here.', 'The Little Apple is better with you in it.',
    'Even the pigeons in Centre Square think you’re doing great.', 'You’re a whole apple.', 'Somebody on Northampton Street is glad you’re here.',
    'Your parking karma is excellent today.', 'You’re as sweet as a farmers’ market peach.', 'Easton’s proud of you. It just doesn’t say it enough.',
    'You’d look great on a mural.', 'Your table’s ready.', 'The good stuff is headed your way.', 'You’re somebody’s favorite regular.'];
  const APPLE = 'M0-26C-14-40-46-36-46-4C-46 26-24 46-11 46C-4 46-3 42 0 42C3 42 4 46 11 46C24 46 46 26 46-4C46-36 14-40 0-26Z';
  const appleIcon = `<svg viewBox="-50 -62 100 112" aria-hidden="true"><path d="${APPLE}"/><path class="st" d="M0-26C0-38 3-48 9-56"/><path class="lf" d="M4-40C10-56 26-58 32-52C26-42 14-38 4-40Z"/></svg>`;
  function tokenSvg() {
    const bottom = T('GOOD FOR ONE');
    return `<svg class="cb-coin" viewBox="-110 -110 220 220" role="img" aria-label="${esc(T('A Little Apple Easton token'))}">
      <defs><radialGradient id="cbg" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="#FCE7A6"/><stop offset=".45" stop-color="#D9A93E"/><stop offset="1" stop-color="#8C6118"/></radialGradient>
        <path id="cbtop" d="M-74 0A74 74 0 0 1 74 0"/><path id="cbbot" d="M-82 0A82 82 0 0 0 82 0"/></defs>
      <circle r="104" fill="#6E4A10"/><circle r="100" fill="url(#cbg)"/><circle r="88" fill="none" stroke="#7A5414" stroke-width="2.5"/>
      <circle r="60" fill="none" stroke="#7A5414" stroke-width="1.5" stroke-dasharray="2 5"/>
      <text class="cb-ring"><textPath href="#cbtop" startOffset="50%" text-anchor="middle">LITTLE APPLE EASTON</textPath></text>
      <text class="cb-ring"><textPath href="#cbbot" startOffset="50%" text-anchor="middle">${esc(bottom)}</textPath></text>
      <text class="cb-ring" x="-90" y="5" text-anchor="middle">★</text><text class="cb-ring" x="90" y="5" text-anchor="middle">★</text>
      <g transform="translate(0 4) scale(.82)"><path d="${APPLE}" fill="#9C6C1A" stroke="#5E3F0C" stroke-width="3"/><path d="M-30-14C-30-26-20-32-12-30" fill="none" stroke="#F7DE95" stroke-width="5" stroke-linecap="round" opacity=".8"/>
        <path d="M0-26C0-38 3-48 9-56" fill="none" stroke="#5E3F0C" stroke-width="5" stroke-linecap="round"/><path d="M4-40C10-56 26-58 32-52C26-42 14-38 4-40Z" fill="#9C6C1A" stroke="#5E3F0C" stroke-width="3"/></g>
    </svg>`;
  }
  // Easton honors: a feel-good story each week, a musician and an Easton employee each month. People nominate on a comment card.
  const HONORS = [
    { k: 'story', title: 'Feel-good story of the week', ask: 'Seen something good happen in Easton? A kindness, a comeback, a neighbor who showed up?', who: 'Who or what is the story about?', why: 'Tell us the story:', ph: 'the barista who walked a lost dog home…' },
    { k: 'musician', title: 'Musician of the month', ask: 'Who’s the Easton musician everyone should hear? Bands, buskers, choirs, solo acts, anyone with a song.', who: 'Musician or band', why: 'Why should everyone hear them?', ph: 'where they play, what they sound like…' },
    { k: 'employee', title: 'Easton employee of the month', ask: 'Who makes your day downtown? The server, the clerk, the bus driver who always waves.', who: 'Their name, and where they work', why: 'What makes them great?', ph: 'remembers my order, makes everyone laugh…' }];
  const honorOf = k => HONORS.find(h => h.k === k);
  const honorNow = () => (TO.data && TO.data.honors) || TO.honors || {};
  const honorLive = h => { const x = honorNow()[h.k]; return x && x.name && (!x.from || x.from <= NOW.ymd) && (!x.until || x.until >= NOW.ymd) ? x : null; };
  // three slim rows: a small photo, the honor, the name and a short preview; the whole story opens in a sheet
  function honorsBlock() {
    return `<div class="sec honors-sec">${esc(T('Easton honors'))}<span class="new-stamp">${esc(T('NEW!'))}</span></div>
      <p class="honors-line">${esc(T("Let's be good apples and plant the right seeds."))}</p>
      <div class="honors">${HONORS.map(h => { const x = honorLive(h);
        return `<div class="honor enamel${x ? ' has' : ''}">
          ${x && x.img ? `<img class="honor-img${x.imgFit === 'contain' ? ' honor-logo' : ''}" src="${esc(x.img)}" alt="${esc(x.imgAlt || x.name)}" loading="lazy">` : ''}
          <div class="honor-body"><div class="honor-k">${esc(T(h.title))}</div>
          ${x ? `<div class="honor-name">${esc(x.name)}</div>${x.where ? `<div class="honor-where">${esc(x.where)}</div>` : ''}${x.blurb ? `<p class="honor-p">${esc(x.blurb)}</p>` : ''}
            <button class="honor-go" type="button" data-honor="${h.k}">${esc(T('Read more'))} →</button>`
            : `<p class="honor-p">${esc(T(h.ask))}</p><button class="honor-go" type="button" data-cbox="${h.k}">${esc(T('Nominate on a comment card'))} →</button>`}</div>
        </div>`; }).join('')}</div>`;
  }
  function honorSheet(k) {
    const h = honorOf(k), x = h && honorLive(h); if (!x) return;
    sheet(`<div class="honor-k">${esc(T(h.title))}</div><h2 class="title glow-pink" style="margin-top:10px">${wear(x.name)}</h2>
      ${x.where ? `<div class="honor-where">${esc(x.where)}</div>` : ''}
      ${x.img ? `<img class="honor-sheet-img${x.imgFit === 'contain' ? ' honor-logo' : ''}" src="${esc(x.img)}" alt="${esc(x.imgAlt || x.name)}">` : ''}
      ${x.blurb ? `<p class="honor-sheet-p">${esc(x.blurb)}</p>` : ''}
      ${x.url ? `<p><a class="honor-link" href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.urlText || x.url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''))}&nbsp;→</a></p>` : ''}
      <div class="btns"><button class="tube-btn off" type="button" data-cbox="${h.k}">${esc(T('Nominate the next one'))}</button></div>`);
  }
  /* ---------- the bulletin board: notes from patrons, and Polaroids people pin and tag to a spot (so the spot can repost
     them, when the person said that's OK). Everything is checked on /admin/ before it goes up. ---------- */
  const NOTE_TINTS = ['#FFF6C9', '#FDE2E4', '#E2F0FB', '#E6F4DD', '#FFFDF6'];
  // likes: everyone sees the same count (from /api/likes); this phone remembers which pins it liked
  const LIKES = { counts: {}, mine: new Set() };
  try { LIKES.mine = new Set(JSON.parse(localStorage.getItem('littleapple-likes') || '[]')); } catch (e) {}
  const likeBtn = n => {
    if (!n.id || n.example) return '';
    const on = LIKES.mine.has(n.id), c = LIKES.counts[n.id] || 0;
    return `<button class="slip-like${on ? ' on' : ''}" type="button" data-like="${esc(n.id)}" aria-pressed="${on}" aria-label="${esc(T(on ? 'Unlike' : 'Like'))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.2 0 3.8 1.3 5.3 3.2 1.5-1.9 3.1-3.2 5.3-3.2 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z"/></svg><span class="n">${c || ''}</span></button>`;
  };
  function paintLikes() {
    document.querySelectorAll('[data-like]').forEach(b => {
      const id = b.dataset.like, on = LIKES.mine.has(id), c = LIKES.counts[id] || 0;
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', T(on ? 'Unlike' : 'Like'));
      b.querySelector('.n').textContent = c || '';
    });
  }
  function loadLikes() {
    if (!notes.some(n => n.id && !n.example)) return;
    fetch('/api/likes', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(d => { if (d && d.counts) { LIKES.counts = d.counts; paintLikes(); } }).catch(() => {});
  }
  function toggleLike(id) {
    const on = !LIKES.mine.has(id);
    if (on) LIKES.mine.add(id); else LIKES.mine.delete(id);
    LIKES.counts[id] = Math.max(0, (LIKES.counts[id] || 0) + (on ? 1 : -1));
    try { localStorage.setItem('littleapple-likes', JSON.stringify([...LIKES.mine])); } catch (e) {}
    paintLikes();
    fetch('/api/likes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, on }) })
      .then(r => r.ok ? r.json() : null).then(d => { if (d && typeof d.count === 'number') { LIKES.counts[id] = d.count; paintLikes(); } }).catch(() => {});
  }
  function noteSlip(n, i) {
    const p = n.place && P[n.place], tilt = [-2.2, 1.6, -1, 2.4, -1.8, 1.1][i % 6];
    return `<figure class="slip${n.photo ? ' pol' : ''}" style="--tilt:${tilt}deg;--tint:${NOTE_TINTS[i % NOTE_TINTS.length]}"><i class="pin" aria-hidden="true"></i>
      ${n.photo ? `<img src="${esc(n.photo)}" alt="${esc(T('A Polaroid someone pinned') + (p ? ' · ' + p.name : ''))}" loading="lazy">` : ''}
      ${n.text ? `<blockquote>${esc(n.text)}</blockquote>` : ''}
      <figcaption>${n.name ? `<span class="slip-by">— ${esc(n.name)}</span>` : ''}${p ? `<button class="slip-at" type="button" data-place="${esc(p.id)}">@ ${esc(p.name)}</button>` : ''}${n.example ? '<span class="example">Example</span>' : ''}${likeBtn(n)}</figcaption></figure>`;
  }
  function boardBlock() {
    // text notes first so a row stays even (Polaroids are on the whole board); a phone shows two, a wide screen three
    const few = [...notes.filter(n => !n.photo), ...notes.filter(n => n.photo)].slice(0, 3);
    return `<div class="sec">${esc(T('Bulletin board'))}</div>
      <div class="pinboard"><div class="pb-head"><p>${esc(T('Notes from people downtown. A kindness you saw, your go-to order, a deal you loved.'))}</p>
        <div class="pb-btns"><button class="tube-btn" type="button" data-note="1">${esc(T('Pin a note'))}</button><button class="tube-btn off" type="button" data-ks="polaroid">${esc(T('Make a Polaroid'))}</button><button class="tube-btn off" type="button" data-ks="postcard">${esc(T('Send a postcard'))}</button><button class="tube-btn off" type="button" data-cbox="1">${esc(T('Comment card'))}${tokenCount() ? ` · ${tokenCount()}` : ''}</button></div></div>
        ${few.length ? `<div class="slips">${few.map(noteSlip).join('')}</div>` : ''}
        ${notes.length > 2 ? `<button class="pb-more" type="button" data-board="1">${esc(T('See the whole board'))} →</button>` : ''}</div>`;
  }
  function boardSheet() {
    sheet(`<h2 class="title glow-pink">${wear(T('Bulletin board'))}</h2><div class="pinboard in-sheet"><div class="slips">${notes.map(noteSlip).join('')}</div></div>
      <div class="btns"><button class="tube-btn" type="button" data-note="1">${esc(T('Pin a note'))}</button></div>`);
  }
  const placeOptions = sel => `<option value="">${esc(T('Nowhere in particular'))}</option>${places.filter(p => !p.example).slice().sort((a, b) => a.name.localeCompare(b.name)).map(p => `<option value="${esc(p.id)}"${p.id === sel ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}`;
  const sendNote = fd => fetch('/', { method: 'POST', body: fd }).then(r => { if (!r.ok) throw new Error(r.status); });
  function noteForm(at) {
    sheet(`<h2 class="title glow-pink">${wear(T('Pin a note'))}</h2>
      <p class="lede" style="color:var(--ink)">${esc(T('It goes up on the board once Martha reads it. Keep it kind.'))}</p>
      <form id="noteform" class="note-form" novalidate>
        <label for="nt-text">${esc(T('Your note'))}</label><textarea id="nt-text" rows="4" maxlength="280" required placeholder="${esc(T('My go-to order, a kindness I saw, a deal I loved…'))}"></textarea>
        <label for="nt-place">${esc(T('Tag a spot (optional)'))}</label><select id="nt-place">${placeOptions(at)}</select>
        <label for="nt-name">${esc(T('Sign it (optional)'))}</label><input id="nt-name" type="text" maxlength="40" placeholder="${esc(T('first name, initials or @handle'))}">
        <p class="err" id="nt-err" hidden></p>
        <div class="btns"><button class="tube-btn" type="submit">${esc(T('Pin it'))}</button></div>
      </form>`);
    $('#noteform').onsubmit = ev => {
      ev.preventDefault();
      const t = $('#nt-text').value.trim(); if (!t) { $('#nt-text').focus(); return; }
      const fd = new FormData(); fd.append('form-name', 'note'); fd.append('bot-field', ''); fd.append('kind', 'note'); fd.append('text', t.slice(0, 280));
      fd.append('place', $('#nt-place').value); fd.append('place_name', $('#nt-place').value ? P[$('#nt-place').value].name : ''); fd.append('name', $('#nt-name').value.trim().slice(0, 40));
      const b = ev.target.querySelector('button[type=submit]'); b.disabled = true;
      sendNote(fd).then(() => { track({ k: 'card', id: 'note' }); sheet(`<h2 class="title glow-pink">${wear(T('Pinned!'))}</h2><p class="lede" style="color:var(--ink)">${esc(T('Thanks. Your note goes up on the board once Martha reads it.'))}</p><div class="btns"><button class="tube-btn" type="button" id="pc-done">${esc(T('Done'))}</button></div>`); })
        .catch(() => { b.disabled = false; const e = $('#nt-err'); e.textContent = T('That didn’t go through. Check your signal and try again.'); e.hidden = false; });
    };
  }
  // "Help with hours": anyone who knows a spot's hours (the owner, staff, a regular) sends them day by day.
  // They go to /admin/ like a note does, and only show in the app once Martha checks them.
  const HRS_DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
  const hrsVal = (p, d) => { const s = p.hours ? (p.hours[d] ?? p.hours.default) : null; if (!s) return { st: 'open', a: '', b: '' }; if (s === 'closed') return { st: 'closed', a: '', b: '' }; const [a, b] = s.split(',')[0].split('-'); return { st: 'open', a, b: b === '23:59' ? '00:00' : b }; };
  function hoursForm(id) {
    const p = P[id]; if (!p) return;
    const fix = !!p.hours;
    const rows = HRS_DAYS.map(d => { const v = hrsVal(p, d); return `<div class="hrs-row" data-hday="${d}">
        <b>${esc(T(d[0].toUpperCase() + d.slice(1)))}</b>
        <input type="time" aria-label="${esc(T('Opens'))}" value="${esc(v.a)}" data-h="a"><span>${esc(T('to'))}</span><input type="time" aria-label="${esc(T('Closes'))}" value="${esc(v.b)}" data-h="b">
        <label class="hrs-closed"><input type="checkbox" data-h="c"${v.st === 'closed' ? ' checked' : ''}> ${esc(T('Closed'))}</label></div>`; }).join('');
    sheet(`<h2 class="title glow-pink">${wear(T(fix ? 'Fix the hours' : 'Help with hours'))}</h2>
      <p class="lede" style="color:var(--ink)"><b>${esc(p.name)}</b>. ${esc(T('Fill in the days you know and leave the rest blank. Martha checks them before they go up.'))}</p>
      <form id="hrsform" class="note-form" novalidate>
        <div class="hrs-grid">${rows}</div>
        <button class="hrs-copy" type="button" id="hrs-copy">${esc(T('Same hours every day? Copy Monday to all'))}</button>
        <label>${esc(T('You are'))}</label>
        <div class="hrs-who"><label class="check"><input type="radio" name="hrswho" value="owner"> ${esc(T('The owner or staff'))}</label><label class="check"><input type="radio" name="hrswho" value="regular" checked> ${esc(T('A regular'))}</label></div>
        <label for="hrs-note">${esc(T('Anything else? (optional)'))}</label><input id="hrs-note" type="text" maxlength="200" placeholder="${esc(T('kitchen closes at 9, closed for the holidays…'))}">
        <label for="hrs-reach">${esc(T('Your email or phone (optional)'))}</label><input id="hrs-reach" type="text" maxlength="120" placeholder="${esc(T('only if we have a question'))}">
        <p class="err" id="hrs-err" hidden></p>
        <div class="btns"><button class="tube-btn" type="submit">${esc(T('Send the hours'))}</button></div>
      </form>`);
    $('#hrs-copy').onclick = () => {
      const rows = [...document.querySelectorAll('.hrs-row')], m = rows[0];
      const a = m.querySelector('[data-h=a]').value, b = m.querySelector('[data-h=b]').value, c = m.querySelector('[data-h=c]').checked;
      rows.slice(1).forEach(r => { r.querySelector('[data-h=a]').value = a; r.querySelector('[data-h=b]').value = b; r.querySelector('[data-h=c]').checked = c; });
    };
    $('#hrsform').onsubmit = ev => {
      ev.preventDefault();
      const err = $('#hrs-err'), hours = {}, lines = [];
      let bad = '';
      document.querySelectorAll('.hrs-row').forEach(r => {
        const d = r.dataset.hday, a = r.querySelector('[data-h=a]').value, b = r.querySelector('[data-h=b]').value;
        if (r.querySelector('[data-h=c]').checked) { hours[d] = 'closed'; lines.push(d + ' closed'); return; }
        if (!a && !b) return;
        if (!a || !b) { bad = T('Each open day needs an opening and a closing time.'); return; }
        hours[d] = `${a}-${b}`; lines.push(`${d} ${fmt(a)}–${fmt(b)}`);
      });
      if (!bad && !Object.keys(hours).length) bad = T('Fill in at least one day.');
      if (bad) { err.textContent = bad; err.hidden = false; return; }
      const fd = new FormData(); fd.append('form-name', 'hours'); fd.append('bot-field', '');
      fd.append('place', id); fd.append('place_name', p.name); fd.append('hours', lines.join('\n')); fd.append('hours_json', JSON.stringify(hours));
      fd.append('who', (document.querySelector('[name=hrswho]:checked') || {}).value || ''); fd.append('note', $('#hrs-note').value.trim().slice(0, 200)); fd.append('contact', $('#hrs-reach').value.trim().slice(0, 120));
      const btn = ev.target.querySelector('button[type=submit]'); btn.disabled = true;
      sendNote(fd).then(() => { track({ k: 'card', id: 'hours' }); sheet(`<h2 class="title glow-pink">${wear(T('Thank you!'))}</h2><p class="lede" style="color:var(--ink)">${esc(T('Got them. Once Martha checks them, the OPEN sign for this spot starts working.'))}</p><div class="btns"><button class="tube-btn" type="button" data-place="${esc(id)}">${esc(T('Back to'))} ${esc(p.name)}</button></div>`); })
        .catch(() => { btn.disabled = false; err.textContent = T('That didn’t go through. Check your signal and try again.'); err.hidden = false; });
    };
  }
  function commentBlock() {
    const n = tokenCount();
    return `<div class="sec">${esc(T('Comment box'))}</div>
      <button class="cb-teaser" type="button" data-cbox="1">
        <span class="cb-mini" aria-hidden="true"><span class="cb-mini-card"></span><span class="cb-mini-box"><i></i><b>COMMENTS</b></span></span>
        <span class="cb-say"><b>${esc(T('Got a comment for management?'))}</b><span>${esc(T('Fill out a card, drop it in the box and get a token for your trouble.'))}</span>
          <span class="cb-go">${esc(T('Fill out a card'))} →</span>${n ? `<span class="cb-have">${esc(T('Tokens'))}: ${n}</span>` : ''}</span>
      </button>`;
  }
  function closeCommentBox() { const r = $('#cbroot'); if (r) r.remove(); }
  function commentBox(topic = '') {
    closeSheet(); closeCommentBox(); flushOutbox();
    let rate = 0;
    const root = document.createElement('div'); root.id = 'cbroot'; root.className = 'cbox';
    root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', T('Comment box'));
    const fresh = () => `<form class="cb-card" id="cbcard" novalidate>
          <div class="cb-head"><b>${esc(T('Comment card'))}</b><span>No. ${String(tokenCount() + 1).padStart(4, '0')}</span></div>
          <div class="cb-q">${esc(T('This card is for'))}</div>
          <div class="cb-yn cb-for">${[['', 'A comment'], ...HONORS.map(h => [h.k, h.title])].map(([k, l]) => `<label><input type="radio" name="cbfor" value="${k}"${k === topic ? ' checked' : ''}> ${esc(T(l))}</label>`).join('')}</div>
          <div class="cb-rate"${topic ? ' hidden' : ''}><div class="cb-q">${esc(T('How was your time downtown?'))}</div>
          <div class="cb-apples" role="group" aria-label="${esc(T('How was your time downtown?'))}">${[1, 2, 3, 4, 5].map(i => `<button type="button" data-cbrate="${i}" aria-pressed="false" aria-label="${i} / 5">${appleIcon}</button>`).join('')}</div></div>
          <div class="cb-contact cb-nom"${topic ? '' : ' hidden'}><label class="cb-q" for="cbwho">${esc(T(topic ? honorOf(topic).who : HONORS[0].who))}</label><input id="cbwho" type="text" maxlength="120"></div>
          <label class="cb-q" for="cbtxt" id="cbtxtq">${esc(T(topic ? honorOf(topic).why : 'Comments, compliments, concerns:'))}</label>
          <textarea id="cbtxt" rows="4" maxlength="600" placeholder="${esc(T(topic ? honorOf(topic).ph : 'more benches. the tacos. that one great dog on Northampton St.'))}"></textarea>
          <div class="cb-q">${esc(T('Would you like a manager to contact you?'))}</div>
          <div class="cb-yn"><label><input type="radio" name="cbyn" value="y"> ${esc(T('Yes'))}</label><label><input type="radio" name="cbyn" value="n"> ${esc(T('No'))}</label><label><input type="radio" name="cbyn" value="w" checked> ${esc(T('I’ll wait by the phone'))}</label></div>
          <div class="cb-contact" id="cbcontact" hidden><label class="cb-q" for="cbreach">${esc(T('Your email or phone'))}</label><input id="cbreach" type="text" maxlength="120" autocomplete="email" placeholder="${esc(T('so management can reach you'))}"></div>
          <button type="submit" class="cb-drop">${esc(T('Drop it in the box'))} ↓</button>
          <p class="cb-fine">${esc(T('Every card goes to management: Martha, who made this app. She reads them all.'))}</p>
        </form>`;
    root.innerHTML = `<button class="sheet-close" type="button" id="cbclose" aria-label="Close">×</button>
      <div class="cb-stage">${fresh()}
        <div class="cb-box" aria-hidden="true"><div class="cb-slot"></div><div class="cb-plate">COMMENTS · SUGGESTIONS</div><div class="cb-lock"></div></div>
        <div class="cb-done" id="cbdone" aria-live="polite"></div>
      </div>`;
    document.querySelector('.app').appendChild(root);
    const wire = () => {
      rate = 0;
      // switching what the card is for: a nomination asks who and why instead of the apple rating
      root.querySelectorAll('[name="cbfor"]').forEach(r => r.onchange = () => {
        const k = root.querySelector('[name="cbfor"]:checked').value, h = honorOf(k);
        root.querySelector('.cb-rate').hidden = !!h; root.querySelector('.cb-nom').hidden = !h;
        if (h) root.querySelector('label[for="cbwho"]').textContent = T(h.who);
        $('#cbtxtq').textContent = T(h ? h.why : 'Comments, compliments, concerns:');
        $('#cbtxt').placeholder = T(h ? h.ph : 'more benches. the tacos. that one great dog on Northampton St.');
      });
      root.querySelectorAll('[name="cbyn"]').forEach(r => r.onchange = () => { const y = root.querySelector('[name="cbyn"]:checked').value === 'y'; $('#cbcontact').hidden = !y; if (y) $('#cbreach').focus(); });
      root.querySelectorAll('[data-cbrate]').forEach(b => b.onclick = () => { rate = +b.dataset.cbrate; root.querySelectorAll('[data-cbrate]').forEach(x => x.setAttribute('aria-pressed', String(+x.dataset.cbrate <= rate))); });
      $('#cbcard').onsubmit = ev => {
        ev.preventDefault();
        const txt = $('#cbtxt'), forK = (root.querySelector('[name="cbfor"]:checked') || {}).value || '', h = honorOf(forK), who = $('#cbwho').value.trim();
        if (h && !who) { $('#cbwho').placeholder = T('Who are you nominating?'); $('#cbwho').focus(); return; }
        if (!txt.value.trim() && (h || !rate)) { txt.placeholder = T('Write something first. Even just “nice.”'); txt.focus(); return; }
        const yn = (root.querySelector('[name="cbyn"]:checked') || {}).value || 'w';
        const card = { rating: rate ? rate + ' / 5' : '', comment: txt.value.trim().slice(0, 600), contact_me: { y: 'Yes', n: 'No', w: 'I’ll wait by the phone' }[yn],
          contact: yn === 'y' ? $('#cbreach').value.trim().slice(0, 120) : '', lang: window.I18N && I18N.lang === 'es' ? 'es' : 'en', card_no: String(tokenCount() + 1), topic: h ? h.title : '', nominee: h ? who.slice(0, 120) : '' };
        if (h) card.rating = '';
        sendCard(card).catch(() => { const q = outbox(); q.push(card); try { localStorage.setItem(CB_OUT, JSON.stringify(q.slice(-20))); } catch (e) {} });
        track({ k: 'card', id: h ? 'nominate-' + h.k : rate ? String(rate) : 'none' });
        txt.blur(); $('#cbcard').classList.add('drop'); root.querySelector('.cb-box').classList.add('fed');
        setTimeout(() => {
          txt.value = '';   // gone, really
          $('#cbcard').hidden = true;
          const n = tokenCount() + 1; try { localStorage.setItem(CB_KEY, String(n)); } catch (e) {}
          let last = ''; try { last = localStorage.getItem(CB_KEY + '-last') || ''; } catch (e) {}
          const pool = LOVES.filter(x => x !== last), love = n === 1 ? LOVES[0] : pool[Math.floor(Math.random() * pool.length)];
          try { localStorage.setItem(CB_KEY + '-last', love); } catch (e) {}
          const done = $('#cbdone');
          done.innerHTML = `<p class="cb-thanks">${esc(T(h ? 'Thanks for the nomination.' : 'Thanks for the suggestion.'))}</p>
            <h3>${esc(T(h ? 'Your nomination is headed to management.' : 'Your suggestion is headed to management.'))}</h3>
            <p class="cb-eta">${esc(T('Estimated response time: any day now.'))}</p>
            <p class="cb-mean">${esc(T('In the meantime, here’s a token.'))}</p>
            <div class="cb-token">${tokenSvg()}</div>
            <p class="cb-love">${esc(T(love))}</p>
            <p class="cb-tally">${n === 1 ? esc(T('Your first token. Start a collection.')) : `${n} ${esc(T('tokens. Look at you, collecting.'))}`}</p>
            <div class="cb-btns"><button class="tube-btn" type="button" id="cbagain">${esc(T('Another card'))}</button><button class="tube-btn" type="button" id="cbok">${esc(T('Keep it'))}</button></div>`;
          done.classList.add('on');
          $('#cbagain').onclick = () => { done.classList.remove('on'); done.innerHTML = ''; root.querySelector('.cb-box').classList.remove('fed'); $('#cbcard').outerHTML = fresh(); wire(); root.scrollTo(0, 0); $('#cbtxt').focus({ preventScroll: true }); };
          $('#cbok').onclick = () => { closeCommentBox(); if (S.tab === 'today') render(true); };
          root.scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' });
          $('#cbok').focus({ preventScroll: true });
        }, calm() ? 150 : 950);
      };
    };
    wire();
    $('#cbclose').onclick = () => { closeCommentBox(); if (S.tab === 'today') render(true); };
    $('#cbclose').focus({ preventScroll: true });
  }
  function keepsakePostcard() {
    if (planItems().length) return postcardSheet(planPostcardSpec());
    sheet(`<h2 class="title glow-pink">${wear('Make a postcard')}</h2>
      <p class="lede" style="color:var(--ink)">Pick a plan to send. Or save a few events to My plan and make a postcard of your own night.</p>
      <div class="list">${guides.map(g => `<button class="row" type="button" data-postcard="${esc(g.id)}"><div style="min-width:0"><div class="row-title">${esc(g.title)}</div><div class="row-sub">${esc(g.who)} · ${esc(g.time)}</div></div></button>`).join('')}</div>`);
  }
  function keepsakePolaroid() { frameMaker(); }
  // The frame maker: pick whose frame first (Little Apple's, an artist's, or any spot with a logo), then the photo
  const FM_LA = { id: 'downtown', title: 'Downtown Easton', where: 'Easton, PA' };
  function frameChoices() {
    const spots = places.filter(p => !p.example && frameFor(p)).map(p => ({ k: 'place', id: p.id, name: p.name, logo: p.logo || (BRANDED[p.id] && BRANDED[p.id].src), own: !!BRANDED[p.id] }));
    const arts = artists.filter(a => BRANDED[a.id]).map(a => ({ k: 'artist', id: a.id, name: a.name, logo: BRANDED[a.id].src, own: true }));
    return [...arts, ...spots].sort((a, b) => a.name.replace(/^the /i, '').localeCompare(b.name.replace(/^the /i, '')));
  }
  function frameMaker(q = '') {
    const all = frameChoices(), qq = q.trim().toLowerCase();
    const list = qq ? all.filter(x => x.name.toLowerCase().includes(qq)) : all;
    const tile = x => `<button class="fm-tile" type="button" data-fm-${x.k}="${esc(x.id)}"><span class="fm-logo"><img src="${esc(x.logo)}" alt="" loading="lazy"></span><span class="fm-name">${esc(x.name)}</span></button>`;
    const grid = list.length ? list.map(tile).join('') : `<p class="fm-none">${esc(T('No frame by that name yet.'))}</p>`;
    if (q !== null && $('#fm-grid')) { $('#fm-grid').innerHTML = grid; return; }
    sheet(`<h2 class="title glow-pink">${wear('Make a Polaroid')}</h2>
      <p class="fm-lede">${esc(T('Pick a frame, then a photo. Your photo stays on your phone.'))}</p>
      <button class="fm-la" type="button" data-fm-la="1"><img src="/img/logo-small.png" alt=""><span><b>${esc(T('Little Apple frame'))}</b><small>${esc(T('Our classic, a different one every time'))}</small></span></button>
      <input class="search fm-q" id="fm-q" type="search" autocomplete="off" enterkeyhint="search" placeholder="${esc(T('Find a spot’s frame'))}" aria-label="${esc(T('Find a spot’s frame'))}">
      <div class="fm-grid" id="fm-grid">${grid}</div>`);
    const inp = $('#fm-q'); inp && inp.addEventListener('input', () => frameMaker(inp.value));
  }
  async function postcardSheet(spec) {
    if (!spec) return;
    track({ k: 'postcard', id: spec.id });
    sheet(`<h2 class="title glow-pink">${wear('Greetings from Easton')}</h2>
      <p class="lede" style="color:var(--ink)">Your plan as a postcard. Send it to whoever's coming.</p>
      <div class="pc-frame"><p class="loading" id="pc-loading">Writing it out…</p><img id="pc-img" alt="A postcard from Easton with your plan" hidden></div>
      <div class="btns"><button class="tube-btn" type="button" id="pc-send" hidden>Send it</button><a class="tube-btn off" id="pc-save" download="easton-postcard.jpg" hidden>Save it</a><button class="tube-btn off" type="button" id="pc-done">Done</button></div>`);
    try {
      const canvas = await drawPostcard(spec);
      const blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', 0.9));
      const url = URL.createObjectURL(blob);
      postcard = { blob, file: new File([blob], keepName('postcard'), { type: 'image/jpeg' }), text: null };
      const img = $('#pc-img'); if (!img) return;
      img.src = url; img.hidden = false; $('#pc-loading').remove();
      const save = $('#pc-save'); save.href = url; save.download = postcard.file.name; save.hidden = false;
      if (navigator.canShare && navigator.canShare({ files: [postcard.file] })) $('#pc-send').hidden = false;
    } catch (e) { const l = $('#pc-loading'); if (l) l.textContent = "The postcard didn't come out. Try again in a moment."; }
  }
  /* ---------- Polaroids ----------
     A selfie (or any photo) from an event or a place, framed as a Polaroid with what it was, where and when, and the
     sign in the corner. Everything happens on the phone: the photo is never uploaded anywhere. */
  let polaroidFor = null;
  // branded frames: a business's or artist's own frame, approved in /admin/ (or kept in site/data/polaroids.json)
  let BRANDED = {};
  function pickPhoto(spec) {
    if (!spec) return;
    if (spec.brand && spec.brand.where) spec.where = spec.brand.where;   // a frame can carry a shorter name that fits its caption line
    polaroidFor = spec; spec.k = spec.brand && spec.brand.nye ? 0 : Math.floor(Math.random() * Math.max(1, ownFrames(spec.brand).length));   // a New Year's Eve frame always comes first
    let input = $('#polaroid-input');
    if (!input) {
      input = document.createElement('input');
      input.type = 'file'; input.accept = 'image/*'; input.id = 'polaroid-input'; input.hidden = true;
      input.addEventListener('change', () => { const f = input.files && input.files[0]; input.value = ''; if (f && polaroidFor) polaroidSheet(polaroidFor, f); });
      document.body.appendChild(input);
    }
    input.click();
  }
  // Aerin's Polaroid frames (site/img/polaroid). For each: the photo window, and where the caption goes so it
  // stays clear of the frame's stamp (x is the left edge, or the right edge when align is 'right').
  const FRAMES = [   // Little Apple frames. Stamps on top: 1, 2, 5, 6, 8. Bottom-left: 3, 9 (and faint ones on 7, 11). Bottom-right: 4, 10.
    { src: '/img/polaroid/frame-1.png', win: [142, 161, 979, 1071], cap: { x: 155, y: 1170, w: 810, align: 'left' } },
    { src: '/img/polaroid/frame-2.png', win: [169, 181, 950, 1099], cap: { x: 180, y: 1195, w: 760, align: 'left' } },
    { src: '/img/polaroid/frame-3.png', win: [152, 137, 966, 1101], cap: { x: 960, y: 1185, w: 440, align: 'right' } },
    { src: '/img/polaroid/frame-4.png', win: [149, 115, 972, 1078], cap: { x: 160, y: 1160, w: 400, align: 'left' }, site: { align: 'left' } },
    { src: '/img/polaroid/frame-5.png', win: [160, 176, 961, 1102], cap: { x: 175, y: 1200, w: 780, align: 'left' } },
    { src: '/img/polaroid/frame-6.png', win: [132, 171, 982, 1074], cap: { x: 150, y: 1175, w: 820, align: 'left' } },
    { src: '/img/polaroid/frame-7.png', win: [155, 166, 964, 1103], cap: { x: 960, y: 1185, w: 520, align: 'right' } },
    { src: '/img/polaroid/frame-8.png', win: [100, 152, 1013, 1082], cap: { x: 115, y: 1185, w: 890, align: 'left' } },
    { src: '/img/polaroid/frame-9.png', win: [101, 152, 1017, 1073], cap: { x: 1005, y: 1165, w: 460, align: 'right' } },
    { src: '/img/polaroid/frame-10.png', win: [100, 149, 1014, 1074], cap: { x: 115, y: 1160, w: 450, align: 'left' }, site: { align: 'left' } },
    { src: '/img/polaroid/frame-11.png', win: [102, 153, 1015, 1075], cap: { x: 1005, y: 1170, w: 540, align: 'right' } },
  ];
  // a frame with a season (['11-27', '01-01']) is only offered between those days, in Easton
  const inSeason = f => { if (f && f.until && past(f.until)) return false; if (!f || !f.season) return true; const md = eastonNow().ymd.slice(5), [a, b] = f.season; return a <= b ? md >= a && md <= b : md >= a || md <= b; };
  // a brand's own frames: its main one, then any more it has (more: [...]), out of season ones left out
  const ownFrames = b => b ? [b, ...(b.more || []).map(m => ({ ...b, full: false, site: undefined, ...m, more: undefined }))].filter(inSeason) : [];
  let frameIndex = Math.floor(Math.random() * FRAMES.length);
  // a spot's frame: their own (polaroids.json or /admin/), or else made on the spot from their logo
  // a spot's New Year's Eve frame (polaroids.json, nye: true), only on its days; it goes in front of their usual frames
  const nyeFrame = id => Object.values(BRANDED).find(f => f.nye && f.place === id && inSeason(f)) || null;
  const nyeOfferFrame = id => Object.values(BRANDED).find(f => f.nye && f.offer === id && inSeason(f)) || null;
  const frameFor = p => { const base = frameBase(p), n = p && nyeFrame(p.id); if (!n) return base;
    const rest = base ? [{ src: base.src, win: base.win, cap: base.cap, site: base.site, full: !!base.full, logo: base.logo, season: base.season }, ...(base.more || []).map(m => ({ logo: base.logo, cap: base.cap, win: base.win, ...m }))] : [];
    return { ...n, id: p.id, more: rest }; };
  const frameBase = p => p && (BRANDED[p.id] || (p.logo ? { id: p.id, kind: 'place', name: p.name, src: '/img/polaroid/frame-1.png', win: [142, 161, 979, 1071], cap: { x: 155, y: 1232, w: 560, align: 'left', only: 'line' }, logo: p.logo } : undefined));
  // The day a photo was taken, from the date the phone's camera saves inside it (EXIF DateTimeOriginal).
  // null when the photo has none (a screenshot, an edited copy) or it makes no sense (in the future, before 2000).
  async function photoDay(file) {
    try {
      const v = new DataView(await file.slice(0, 262144).arrayBuffer());
      if (v.getUint16(0) !== 0xFFD8) return null;
      let o = 2;
      while (o + 4 < v.byteLength) {
        const mark = v.getUint16(o), len = v.getUint16(o + 2);
        if (mark === 0xFFE1 && v.getUint32(o + 4) === 0x45786966) { // "Exif"
          const t = o + 10, le = v.getUint16(t) === 0x4949, u16 = x => v.getUint16(x, le), u32 = x => v.getUint32(x, le);
          const tags = ifd => { const out = {}, n = u16(t + ifd); for (let i = 0; i < n; i++) { const e = t + ifd + 2 + i * 12; out[u16(e)] = e; } return out; };
          const text = e => { const cnt = u32(e + 4), at = cnt > 4 ? t + u32(e + 8) : e + 8; let str = ''; for (let i = 0; i < Math.min(cnt, 19); i++) str += String.fromCharCode(v.getUint8(at + i)); return str; };
          const ifd0 = tags(u32(t + 4)), exif = ifd0[0x8769] ? tags(u32(ifd0[0x8769] + 8)) : {};
          const e = exif[0x9003] || exif[0x9004] || ifd0[0x0132]; if (!e) return null;
          const m = text(e).match(/^(\d{4}):(\d{2}):(\d{2})/); if (!m) return null;
          const ymd = `${m[1]}-${m[2]}-${m[3]}`;
          return ymd >= '2000-01-01' && ymd <= eastonNow().ymd ? ymd : null;
        }
        if ((mark & 0xFF00) !== 0xFF00 || mark === 0xFFDA) return null;
        o += 2 + len;
      }
    } catch (e) {}
    return null;
  }
  async function drawPolaroid(spec, file) {
    await Promise.all(['900 40px Grandstander', '700 22px Grandstander', '40px "Covered By Your Grace"'].map(f => document.fonts && document.fonts.load ? document.fonts.load(f) : null));
    // the date is always worked out now: the day the photo was taken, or else today in Easton (never the day the app was opened)
    const day = (await photoDay(file)) || eastonNow().ymd;
    // a brand's own frames come first (starting on a random one when it has several); "Another frame" goes through
    // the rest of them, then Aerin's frames
    const own = ownFrames(spec.brand), all = [...own, ...FRAMES];
    const fr = own.length ? all[(spec.k || 0) % all.length] : FRAMES[frameIndex % FRAMES.length];
    // an artist's own frame carries their art; their name is written beside it, unless the frame already says it (cap.named)
    const named = spec.artist && own.includes(fr) && fr.cap && fr.cap.only === 'line' && !fr.cap.named;
    spec = { ...spec, line: T([named ? spec.title : (spec.where || ''), longDay(day)].filter(Boolean).join(' · ')) };
    const url = URL.createObjectURL(file);
    const [photo, frame, brick, mkt] = await Promise.all([loadImg(url), loadImg(fr.src), fr.full ? null : loadImg('/img/brick.jpg'), spec.market ? loadImg('/img/biz/easton-public-market.png').catch(() => null) : null]);
    const logo = fr.logo ? await loadImg(fr.logo).catch(() => null) : null;
    URL.revokeObjectURL(url);
    const W = fr.full ? frame.width : 1300, H = fr.full ? frame.height : 1580, c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    g.save();
    if (!fr.full) {
      // the Polaroid lies on the brick wall
      const bs = Math.max(W / brick.width, H / brick.height);
      g.drawImage(brick, (W - brick.width * bs) / 2, (H - brick.height * bs) / 2, brick.width * bs, brick.height * bs);
      g.fillStyle = 'rgba(16,8,6,.55)'; g.fillRect(0, 0, W, H);
      g.translate(W / 2, H / 2); g.rotate(-0.03); g.translate(-frame.width / 2, -frame.height / 2);
    }
    // the photo fills the window, from the middle, warmed a touch like old film
    const [x0, y0, x1, y1] = fr.win, pad = 8, ww = x1 - x0 + 2 * pad, wh = y1 - y0 + 2 * pad;
    const pw = photo.naturalWidth || photo.width, ph = photo.naturalHeight || photo.height, sc = Math.max(ww / pw, wh / ph);
    const cw = ww / sc, ch = wh / sc;
    g.save(); g.filter = 'contrast(1.06) saturate(1.1) sepia(0.16) brightness(1.02)';
    g.drawImage(photo, (pw - cw) / 2, (ph - ch) / 2, cw, ch, x0 - pad, y0 - pad, ww, wh); g.restore();
    const vg = g.createRadialGradient((x0 + x1) / 2, (y0 + y1) / 2, Math.min(ww, wh) * 0.35, (x0 + x1) / 2, (y0 + y1) / 2, Math.max(ww, wh) * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(40,20,10,.3)');
    g.fillStyle = vg; g.fillRect(x0 - pad, y0 - pad, ww, wh);
    // the frame on top, with a soft shadow on the wall
    if (!fr.full) { g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 28; g.shadowOffsetY = 10; }
    g.drawImage(frame, 0, 0); g.shadowColor = 'transparent';
    // a frame made from a logo: printed on the paper bottom-right, inked in so a white background disappears
    if (logo) {
      // trim the logo's empty margins (clear or white) first, so every logo prints as big as the space allows
      const [sx, sy, lw, lh] = logoBox(logo), s = Math.min(300 / lw, 240 / lh);
      const dw = lw * s, dh = lh * s, cx = 868, cy = 1245;
      g.save(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = 0.94;
      const r = Math.min(dw, dh) * 0.12; g.beginPath(); g.roundRect ? g.roundRect(cx - dw / 2, cy - dh / 2, dw, dh, r) : g.rect(cx - dw / 2, cy - dh / 2, dw, dh); g.clip();
      g.drawImage(logo, sx, sy, lw, lh, cx - dw / 2, cy - dh / 2, dw, dh); g.restore();
    }
    // a market vendor: the Easton Public Market logo stuck on the photo's bottom-left corner, like a sticker
    if (mkt) {
      const sz = Math.round((x1 - x0) * 0.2), edge = Math.round(sz * 0.05);
      g.save(); g.translate(x0 + sz * 0.42, y1 - sz * 0.42); g.rotate(-0.12);
      g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 10; g.shadowOffsetY = 4;
      g.fillStyle = '#F4ECDA'; g.fillRect(-sz / 2 - edge, -sz / 2 - edge, sz + edge * 2, sz + edge * 2); g.shadowColor = 'transparent';
      g.drawImage(mkt, -sz / 2, -sz / 2, sz, sz); g.restore();
    }
    // the app's address, small, along the bottom of every Polaroid: under the caption on Aerin's frames (left on the two
    // with a stamp bottom-right), bottom-left on branded frames (their logo is on the right), or where the frame says (site)
    const st = fr.site || (FRAMES.includes(fr) ? {} : { align: 'left' });
    g.save(); g.font = '700 22px Grandstander, sans-serif'; g.textAlign = st.align || 'right'; g.fillStyle = st.color || 'rgba(70,52,40,.62)';
    g.fillText('littleappleeaston.com', st.x ?? (st.align === 'left' ? x0 : x1), st.y ?? frame.height - 54); g.restore();
    // the caption, written on the frame in marker, clear of the stamp
    const cap = fr.cap;
    if (cap.only === 'none') { g.restore(); c.line = spec.line; return c; }
    if (cap.only === 'line') {
      // the frame already carries the name: just where and when, handwritten on its line
      g.save(); g.translate(cap.x, cap.y); g.textAlign = cap.align; g.fillStyle = cap.color || '#111';
      const font = px => { g.font = `${px}px "Covered By Your Grace", cursive`; };
      let px = 52; font(px);
      while (g.measureText(spec.line).width > cap.w && px > 44) font(px -= 2);
      const parts = spec.line.split(' · ');
      if (g.measureText(spec.line).width > cap.w && parts.length === 2) {
        // too long for one line beside the logo: where on top, when underneath
        px = 52; font(px);
        while (Math.max(...parts.map(t => g.measureText(t).width)) > cap.w && px > 28) font(px -= 2);
        g.fillText(parts[0], 0, -px * 0.5); g.fillText(parts[1], 0, px * 0.5);
      } else {
        while (g.measureText(spec.line).width > cap.w && px > 28) font(px -= 2);
        g.fillText(spec.line, 0, 0);
      }
      g.restore(); g.restore();
      c.line = spec.line;
      return c;
    }
    const sizeTo = (text, base, min, f) => { let px = base; g.font = f(px); while (g.measureText(text).width > cap.w && px > min) { px -= 2; g.font = f(px); } return px; };
    const fit = text => { let t = text; while (g.measureText(t).width > cap.w && t.length > 4) t = t.slice(0, -2); return t === text ? t : t.trimEnd() + '…'; };
    g.save(); g.translate(cap.x, cap.y); g.rotate(-0.02); g.textAlign = cap.align;
    // the title on one line if it fits, otherwise two
    g.fillStyle = '#2A1A10';
    const tpx = sizeTo(spec.title, 70, 46, px => `${px}px "Covered By Your Grace", cursive`);
    let lines = [spec.title];
    if (g.measureText(spec.title).width > cap.w) {
      const words = spec.title.split(' '); let first = '';
      while (words.length && g.measureText((first + ' ' + words[0]).trim()).width <= cap.w) first = (first + ' ' + words.shift()).trim();
      lines = [first || fit(spec.title), words.join(' ')].filter(Boolean);
    }
    lines.slice(0, 2).forEach((l, i) => g.fillText(fit(l), 0, i * tpx * 0.95));
    const below = (Math.min(lines.length, 2) - 1) * tpx * 0.95;
    g.fillStyle = '#941818'; sizeTo(spec.line.toUpperCase(), 28, 18, px => `900 ${px}px Grandstander, sans-serif`); g.fillText(fit(spec.line.toUpperCase()), cap.align === 'right' ? 0 : 3, 52 + below);
    g.restore();
    g.restore();
    c.line = spec.line;
    return c;
  }
  let polaroidPhoto = null;
  async function polaroidSheet(spec, file, again) {
    polaroidPhoto = file;
    if (!again) track({ k: 'polaroid', id: spec.id });
    sheet(`<h2 class="title glow-pink">${wear('Your Polaroid')}</h2>
      <p class="lede" style="color:var(--ink)">Made right here on your phone. Your photo isn't uploaded anywhere unless you pin it to the board.</p>
      <div class="pc-frame"><p class="loading" id="pc-loading">Shaking it like a Polaroid…</p><img id="pc-img" class="polaroid-img" alt="Your Polaroid: ${esc(spec.title)}" hidden></div>
      <div class="btns"><button class="tube-btn" type="button" id="pc-send" hidden>Send it</button><a class="tube-btn off" id="pc-save" download="easton-polaroid.jpg" hidden>Save it</a>
        <button class="tube-btn off" type="button" id="pc-frame">Another frame</button><button class="tube-btn off" type="button" id="pc-again">Use another photo</button><button class="tube-btn off" type="button" id="pc-pin" hidden>${esc(T('Pin it to the board'))}</button><button class="tube-btn off" type="button" id="pc-done">Done</button></div>
      <form id="pinform" class="note-form" hidden novalidate>
        <label for="pn-place">${esc(T('Tag the spot'))}</label><select id="pn-place">${placeOptions(spec.place || '')}</select>
        <label for="pn-text">${esc(T('Say something (optional)'))}</label><input id="pn-text" type="text" maxlength="140">
        <label for="pn-name">${esc(T('Credit (optional)'))}</label><input id="pn-name" type="text" maxlength="40" placeholder="${esc(T('first name, initials or @handle'))}">
        <label class="check"><input type="checkbox" id="pn-ok" checked> <span id="pn-oktxt">${esc(T('It’s OK for the spot I tagged to repost my Polaroid, with credit.'))}</span></label>
        <p class="err" id="pn-err" hidden></p>
        <div class="btns"><button class="tube-btn" type="submit">${esc(T('Pin it'))}</button></div>
      </form>`);
    try {
      const canvas = await drawPolaroid(spec, file);
      const blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', 0.9));
      const url = URL.createObjectURL(blob);
      postcard = { blob, file: new File([blob], keepName('polaroid'), { type: 'image/jpeg' }), text: (window.I18N && I18N.lang === 'es') ? `${spec.title}, ${canvas.line}. Lo encontré en Little Apple Easton: https://littleappleeaston.com` : `${spec.title}, ${canvas.line}. Found it on Little Apple Easton: https://littleappleeaston.com` };
      const img = $('#pc-img'); if (!img) return;
      img.src = url; img.hidden = false; $('#pc-loading').remove();
      const save = $('#pc-save'); save.href = url; save.download = postcard.file.name; save.hidden = false;
      if (navigator.canShare && navigator.canShare({ files: [postcard.file] })) $('#pc-send').hidden = false;
      // pin it to the board: the Polaroid is sent (only now) to be checked, tagged to a spot so that spot can repost it
      const pin = $('#pc-pin'), pf = $('#pinform'); pin.hidden = false;
      pin.onclick = () => { pf.hidden = false; pin.hidden = true; pf.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'center' }); };
      pf.onsubmit = ev => {
        ev.preventDefault();
        const at = $('#pn-place').value, fd = new FormData();
        fd.append('form-name', 'note'); fd.append('bot-field', ''); fd.append('kind', 'polaroid'); fd.append('text', $('#pn-text').value.trim().slice(0, 140));
        fd.append('place', at); fd.append('place_name', at ? P[at].name : ''); fd.append('name', $('#pn-name').value.trim().slice(0, 40));
        fd.append('repost', $('#pn-ok').checked && at ? 'yes' : 'no'); fd.append('photo', postcard.file);
        const b = pf.querySelector('button[type=submit]'); b.disabled = true;
        sendNote(fd).then(() => { track({ k: 'card', id: 'pin-polaroid' }); pf.innerHTML = `<p class="pinned">${esc(T('Pinned! It goes up on the board once Martha checks it.'))}</p>`; })
          .catch(() => { b.disabled = false; const e = $('#pn-err'); e.textContent = T('That didn’t go through. Check your signal and try again.'); e.hidden = false; });
      };
    } catch (e) { const l = $('#pc-loading'); if (l) l.textContent = "That photo didn't take. Try another one."; }
  }
  // easton-polaroid-2026-12-14-1942.jpg: the day and time it was made, in Easton
  const keepName = kind => { const n = eastonNow(), m = n.min ?? 0; return `easton-${kind}-${n.ymd}-${String(Math.floor(m / 60)).padStart(2, '0')}${String(m % 60).padStart(2, '0')}.jpg`; };
  const longDay = ymd => { const d = ymdDate(ymd); return `${DAY_NAMES[d.getUTCDay()]}, ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`; };
  function eventPolaroidSpec(key) {
    const o = findOcc(key); if (!o) return null;
    const p = P[o.place];
    // an organizer's own frame, named on the event (frame: an id in polaroids.json)
    return { id: o.id, place: p ? p.id : '', title: o.title, where: p ? p.name : (o.where || ''), brand: o.frame && BRANDED[o.frame] ? BRANDED[o.frame] : frameFor(p) };
  }
  // the neighborhood written on a place's Polaroid
  const POLAROID_WHERE = { downtown: 'Downtown Easton', 'west-ward': 'West Ward, Easton', 'college-hill': 'College Hill, Easton', southside: 'South Side, Easton', pburg: 'Downtown Phillipsburg' };
  function placePolaroidSpec(id) {
    const p = P[id]; if (!p) return null;
    // inside the Easton Public Market: the market's logo goes on as a sticker instead of writing "Downtown Easton"
    // (the market's own frame already prints its logo, so no sticker on that one)
    const market = !!(p.inMarket || (id === 'market' && !BRANDED.market));
    return { id, place: id, title: p.name, where: market ? '' : POLAROID_WHERE[areaOf(p)] || 'Downtown Easton', market, brand: frameFor(p) };
  }
  function artistPolaroidSpec(id) {
    const a = artists.find(x => x.id === id); if (!a) return null;
    return { id, title: a.name, where: 'Downtown Easton', artist: true, brand: BRANDED[id] };
  }
  function sendPostcard() {
    if (!postcard || !navigator.share) return;
    navigator.share({ files: [postcard.file], text: postcard.text || ((window.I18N && I18N.lang === 'es') ? 'Nos vemos en el centro. Trae la cámara, vamos a hacer una Polaroid. https://littleappleeaston.com' : 'See you downtown. Bring your camera, we\'re making a Polaroid. https://littleappleeaston.com') }).catch(() => {});
  }

  /* ---------- put it on your home screen ----------
     The app's only pop-up after the welcome: a slim strip at the bottom, on someone's second visit (a visit is a new
     tab or a fresh open), shown once ever. Android and desktop Chrome get a real Add button; iPhone gets the two taps
     from Safari's share menu. Never shown once the app is already on the home screen. */
  let installPrompt = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; });
  const standalone = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let visitN = 1;
  try {
    visitN = Number(localStorage.getItem('littleapple-visits') || 0);
    if (!sessionStorage.getItem('littleapple-visit')) { visitN += 1; localStorage.setItem('littleapple-visits', String(visitN)); sessionStorage.setItem('littleapple-visit', '1'); }
  } catch (e) {}
  function homeScreenTip(tries = 0) {
    if (standalone() || $('#a2hs') || visitN < 2) return;
    try { if (localStorage.getItem('confluence-a2hs')) return; } catch (e) { return; }
    // wait for a quiet moment: no welcome, sheet, coupon or tour open
    if ($('#welcome') || $('#scrim') || $('#tour') || $('#biteroot')) return tries < 6 && setTimeout(() => homeScreenTip(tries + 1), 10000);
    const ios = isIOS();
    if (!ios && !installPrompt) return;
    try { localStorage.setItem('confluence-a2hs', 'shown'); } catch (e) {}
    const el = document.createElement('aside');
    el.className = 'a2hs-strip'; el.id = 'a2hs'; el.setAttribute('role', 'note'); el.setAttribute('aria-label', T('Put Little Apple Easton on your home screen'));
    el.innerHTML = `<img src="/icon-192.png" alt="" width="30" height="30">
      <p><b>${esc(T('Keep Easton in your pocket'))}.</b> ${ios ? esc(T('Tap')) + ' <span class="a2hs-share" aria-label="' + esc(T('the Share button')) + '">' + esc(T('Share')) + ' <svg viewBox="0 0 16 20" width="12" height="15" aria-hidden="true"><path d="M8 1v12M3.5 5.5 8 1l4.5 4.5M2 9v9h12V9" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span>' + esc(T(', then')) + ' <b>' + esc(T('Add to Home Screen')) + '</b>.' : esc(T('It opens like an app, no download.'))}</p>
      ${ios ? '' : `<button class="a2hs-add" type="button" id="a2hs-install">${esc(T('Add it'))}</button>`}
      <button class="a2hs-sx" type="button" id="a2hs-close" aria-label="${esc(T('No thanks'))}">×</button>`;
    document.querySelector('.app').appendChild(el);
  }
  function closeHomeScreenTip(done) {
    const el = $('#a2hs'); if (el) el.remove();
    try { localStorage.setItem('confluence-a2hs', done ? 'added' : 'no-thanks'); } catch (e) {}
  }
  setTimeout(homeScreenTip, 20000);


  /* ---------- helpers ---------- */
  const T = s => (window.I18N ? I18N.t(s) : s);   // Spanish when it's chosen (site/assets/i18n.js)
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const initials = n => n.replace(/&/g, '').split(/\s+/).filter(Boolean).map(w => w[0]).slice(0, 2).join('').toUpperCase();
  const exTag = x => x.example ? ' <span class="example">Example</span>' : '';
  const dirLink = (addr, kind) => kind === 'apple'
    ? 'https://maps.apple.com/?daddr=' + encodeURIComponent(addr)
    : 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(addr);
  const shortAddr = a => (a || '').replace(/, Easton, PA$/, '');

  // Old neon: in a lit word, one tube may be burned out and another may flicker.
  // Seeded from the text, so a word always wears the same way.
  function wear(text, seed = 0) {
    text = T(text);
    const chars = [...String(text)];
    const letters = chars.map((c, i) => /[A-Za-z]/.test(c) && i > 0 ? i : -1).filter(i => i >= 0);
    if (letters.length < 3) return esc(text);
    let h = seed + 7;
    for (const c of chars) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const dead = h % 3 !== 0 ? letters[h % letters.length] : -1;
    let fl = letters[(h >>> 7) % letters.length];
    if (fl === dead || (h >>> 4) % 2) fl = -1;
    return chars.map((c, i) => i === dead ? `<span class="sputter">${esc(c)}</span>` : i === fl ? `<span class="flicker2">${esc(c)}</span>` : esc(c)).join('');
  }
  const neon = (text, color = 'pink', seed) => `<span class="glow-${color}">${wear(text, seed)}</span>`;
  const pinColor = p => TYPES[p.type].pin;

  // until an artist sends their own photo: a plain head-and-shoulders silhouette on cream
  const SILHOUETTE = '<svg class="art" viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" fill="#E9D5BF"/><circle cx="50" cy="39" r="17" fill="#6B5A4E"/><path d="M13 100c0-24 16-37 37-37s37 13 37 37z" fill="#6B5A4E"/></svg>';
  const artistArt = a => a.photo ? `<img class="art" src="${esc(a.photo)}" alt="" style="object-fit:cover">` : SILHOUETTE;

  /* ---------- the big sign ---------- */
  /* ---------- the sign at the top of Today ---------- */
  // A real photo of an Easton sign goes here (settings.json "heroPhoto"); until then, just the neon script.
  let heroPhoto = null;
  function heroSign() {
    const nyeOn = TO.season && TO.season.theme === 'nye';
    const script = `${nyeOn ? '<span class="hero-disco" aria-hidden="true"><img src="/img/nye-disco-apple.png" alt=""></span>' : ''}<img class="hero-logo" src="/img/logo-bite.png" alt="Little Apple Easton" width="1200" height="422">`;
    const ta = TO.artist && TO.artist.art && TO.artist.art.banner ? TO.artist : null;
    if (ta) { const who = artists.find(x => x.id === ta.artist); return `<figure class="hero has-photo"><div class="photo"><img src="${esc(ta.art.banner)}" alt="${esc(ta.art.alt || 'Artwork by ' + (who ? who.name : 'this month\'s artist'))}">
      <figcaption>Takeover by ${esc(who ? who.name : 'this month\'s artist')}</figcaption></div>${script}</figure>`; }
    if (heroPhoto) return `<figure class="hero has-photo" style="margin-bottom:0"><div class="photo"><img src="${esc(heroPhoto.src)}" alt="${esc(heroPhoto.alt || 'A sign in downtown Easton')}">
      ${heroPhoto.credit ? `<figcaption>${esc(heroPhoto.credit)}</figcaption>` : ''}</div>${script}</figure>`;
    return `<div class="hero"><span class="hero-stk" aria-hidden="true"><img class="hs-mega" src="/img/hero-megaphone.png" alt=""><span class="hs-watch"><img src="/img/hero-watch.png" alt=""><svg class="hs-hands" viewBox="-100 -100 200 200"><g class="hs-h"><path d="M0 12 L-5 0 L0 -50 L5 0 Z"/></g><g class="hs-m"><path d="M0 14 L-3.4 0 L0 -78 L3.4 0 Z"/></g><circle r="7"/></svg></span></span>${script}</div>`;
  }

  // WJRH 104.9, Lafayette College radio, live. Centered under "Presented by". The player lives outside
  // the screens, so the music keeps going while people move around the app.
  const RADIO_URL = 'https://internetstreamer.lafayette.edu/';
  let radio = null, radioOn = false;
  function radioButton() {
    return `<button class="radio-btn${radioOn ? ' on' : ''}" type="button" id="radiobtn" aria-pressed="${radioOn}" aria-label="${esc(T(radioOn ? 'Stop WJRH, Lafayette College radio' : 'Play WJRH, Lafayette College radio, live'))}">
      <span class="rb-icon" aria-hidden="true">${radioOn ? '<i></i><i></i><i></i>' : '<svg viewBox="0 0 10 12"><path d="M1 1 L9.5 6 L1 11 Z"/></svg>'}</span><span class="rb-txt"><b><span class="rb-live">${esc(T('Live'))}</span> WJRH 104.9</b><small>${esc(T(radioOn ? 'Playing · tap to stop' : 'Tap for Lafayette College radio'))}</small></span></button>`;
  }
  function refreshRadio() { const b = $('#radiobtn'); if (b) b.outerHTML = radioButton(); }
  function toggleRadio() {
    if (!radio) {
      radio = new Audio(); radio.preload = 'none';
      radio.addEventListener('pause', () => { radioOn = false; refreshRadio(); });
      radio.addEventListener('playing', () => { radioOn = true; refreshRadio(); });
      radio.addEventListener('error', () => { radioOn = false; refreshRadio(); const b = $('#radiobtn small'); if (b) b.textContent = T("Can't reach it now"); });
    }
    if (radioOn) { radio.pause(); radio.removeAttribute('src'); radio.load(); radioOn = false; refreshRadio(); return; }
    radio.src = RADIO_URL + '?t=' + Date.now();   // always join the live broadcast, not a stale buffer
    radioOn = true; refreshRadio();
    radio.play().catch(() => { radioOn = false; refreshRadio(); });
    track({ k: 'out', id: 'wjrh-radio' });
  }

  // Two-column blocks on wide screens: deal each card into whichever column is shorter so neither side ends early.
  // Runs after Today renders, when images load (heights change) and on resize. Phones keep the written order.
  function balanceCols() { document.querySelectorAll('#screen .today-cols[data-balance]').forEach(balanceBox); }
  function balanceBox(box) {
    const cols = box.querySelectorAll(':scope > .tcol'); if (cols.length !== 2) return;
    if (!box.__order) box.__order = [...box.querySelectorAll(':scope > .tcol > .tb')];
    const items = box.__order;
    if (innerWidth < 760) { items.forEach(el => cols[0].appendChild(el)); return; }
    // both columns are the same width, so measure every card once in the left column, then try every split
    // (the first card stays top-left, each column keeps the written order) and keep the most even one
    items.forEach(el => cols[0].appendChild(el));
    const hs = items.map(el => el.getBoundingClientRect().height + 16), n = items.length;
    let best = 1, diff = Infinity;
    if (n <= 14) for (let m = 0; m < 1 << n; m++) {
      if (m & 1) continue;
      let a = 0, b = 0; for (let i = 0; i < n; i++) (m >> i & 1) ? (b += hs[i]) : (a += hs[i]);
      if (Math.abs(a - b) < diff) { diff = Math.abs(a - b); best = m; }
    }
    items.forEach((el, i) => cols[best >> i & 1].appendChild(el));
  }
  addEventListener('resize', () => { clearTimeout(balanceCols._t); balanceCols._t = setTimeout(balanceCols, 150); });

  // the pocket watch beside the sign keeps Easton time
  function setWatch() {
    const m = eastonNow().min, h = $('#screen .hs-h'), mm = $('#screen .hs-m');
    if (h) h.setAttribute('transform', `rotate(${((m / 60) % 12) * 30})`);
    if (mm) mm.setAttribute('transform', `rotate(${(m % 60) * 6})`);
  }
  setInterval(setWatch, 20000);

  /* ---------- rows & cards ---------- */
  // a takeover's event row: their logo, their color and a Takeover tag
  const tkRowBits = o => { const tk = tkOf(o.place) || tkOf(o.host), p = tk && P[tk.place]; return tk && p ? { cls: ' tk-row', style: tkStyle(tk), logo: p.logo ? `<img class="tk-logo" src="${esc(p.logo)}" alt="">` : '', tag: takeoverTag } : { cls: '', style: '', logo: '', tag: '' }; };
  function evRow(o) {
    const p = P[o.place], tk = tkRowBits(o);
    const end = saved.has(o.key) ? '<span class="tag glow-lime">Saved</span>'
      : o.free ? '<span class="tag glow-teal">FREE</span>' : `<span class="tag">${esc(o.price || '')}</span>`;
    return `<button class="row${tk.cls}" type="button" data-ev="${esc(o.key)}"${tk.style}>${tk.logo}
      <div class="time glow-red">${fmt(o.start).replace(' ', '&nbsp;')}${o.end ? `<small>till ${fmt(o.end)}</small>` : ''}</div>
      <div style="min-width:0"><div class="row-title">${esc(o.title)}</div><div class="row-sub">${esc(p ? p.name : (o.where || ''))}</div></div>
      <div class="row-end">${tk.tag}${end}${o.example ? '<span class="example">Example</span>' : ''}</div>
    </button>`;
  }
  function laterRow(o, withMonth) {
    const p = P[o.place], d = ymdDate(o.ymd), tk = tkRowBits(o);
    if (withMonth) return laterRow(o).replace(/<div class="time glow-red">[\s\S]*?<\/div>/, `<div class="time glow-red">${esc(T(MONTHS[d.getUTCMonth()]))}&nbsp;${d.getUTCDate()}<small>${esc(T(DAY_NAMES[d.getUTCDay()]))}${o.start ? ' ' + fmt(o.start) : ''}</small></div>`);
    const end = saved.has(o.key) ? '<span class="tag glow-lime">Saved</span>' : o.free ? '<span class="tag glow-teal">FREE</span>' : '';
    return `<button class="row${tk.cls}" type="button" data-ev="${esc(o.key)}"${tk.style}>${tk.logo}
      <div class="time glow-red">${esc(T(DAY_NAMES[d.getUTCDay()]))}&nbsp;${d.getUTCDate()}${o.start ? `<small>${fmt(o.start)}</small>` : ''}</div>
      <div style="min-width:0"><div class="row-title">${esc(o.title)}</div><div class="row-sub">${esc(p ? p.name : (o.where || ''))}</div></div>
      <div class="row-end">${tk.tag}${end}${o.example ? '<span class="example">Example</span>' : ''}</div>
    </button>`;
  }
  function marketCard(o) {
    return `<button class="feature enamel" type="button" data-ev="${esc(o.key)}">
      <div class="time glow-yellow">${fmt(o.start).replace(' ', '&nbsp;')}</div>
      <div style="min-width:0"><div class="name glow-yellow">${wear(o.title)}</div><div class="row-sub" style="white-space:normal">${esc(P[o.place] ? P[o.place].name : '')} · till ${fmt(o.end)}</div></div>
    </button>`;
  }
  function plaque(p, lit) {
    if (p.photo || p.logo) return `<div class="plaque${p.logo ? ' has-logo' : ''}"><img src="${esc(p.photo || p.logo)}" alt=""></div>`;
    return `<div class="plaque ${lit ? 'glow-' + TYPES[p.type].glow : 'dead'}">${esc(initials(p.name))}</div>`;
  }
  /* ---------- neighborhoods: Downtown, West Ward, College Hill, South Side, and the P’burg side ----------
     A place's "area" comes from places.json. Listings published later without one get it from their pin:
     Bushkill Creek splits College Hill from the rest, 7th St. splits Downtown from the West Ward, the Lehigh splits off the South Side. */
  const AREAS = [['all', 'All Easton'], ['downtown', 'Downtown'], ['west-ward', 'West Ward'], ['college-hill', 'College Hill'], ['southside', 'South Side'], ['pburg', 'Free Bridge · P’burg side']];
  const AREA_NAME = { downtown: 'Downtown', 'west-ward': 'West Ward', 'college-hill': 'College Hill', southside: 'South Side', pburg: 'The P’burg side' };
  const CREEK = [[-75.200, 40.6960], [-75.2095, 40.6955], [-75.2152, 40.6952], [-75.2214, 40.7005], [-75.2400, 40.7040]];
  function creekLat(lng) {
    if (lng >= CREEK[0][0]) return CREEK[0][1];
    for (let i = 0; i < CREEK.length - 1; i++) { const [x1, y1] = CREEK[i], [x2, y2] = CREEK[i + 1]; if (lng <= x1 && lng >= x2) return y1 + (y2 - y1) * (x1 - lng) / (x1 - x2); }
    return CREEK[CREEK.length - 1][1];
  }
  // Rough line of the Lehigh River, east to west, for places saved without an area.
  const RIVER = [[-75.200, 40.6870], [-75.205, 40.6862], [-75.212, 40.6847], [-75.218, 40.6830], [-75.225, 40.6820], [-75.235, 40.6800], [-75.245, 40.6770]];
  function riverLat(lng) {
    if (lng >= RIVER[0][0]) return RIVER[0][1];
    for (let i = 0; i < RIVER.length - 1; i++) { const [x1, y1] = RIVER[i], [x2, y2] = RIVER[i + 1]; if (lng <= x1 && lng >= x2) return y1 + (y2 - y1) * (x1 - lng) / (x1 - x2); }
    return RIVER[RIVER.length - 1][1];
  }
  function areaOf(p) {
    if (p.area) return p.area;
    if (p.lat == null || p.lng == null) return 'downtown';
    if (acrossDelaware(p)) return 'pburg';   // over the Free Bridge, in downtown Phillipsburg, NJ
    if (p.lat < riverLat(p.lng)) return 'southside';
    if (p.lat > creekLat(p.lng)) return p.lng > -75.235 ? 'college-hill' : 'downtown';
    return p.lng > -75.2178 ? 'downtown' : p.lng > -75.245 ? 'west-ward' : 'downtown';
  }
  // The P’burg side is downtown Phillipsburg only: a short, safe walk over the Free Bridge. A listing across the
  // Delaware has to be within PBURG_WALK metres (about 7 minutes on foot) of the bridge's Jersey end, at Main St.,
  // or it isn't shown at all. Everything in Easton is west of the river, so the line at -75.203 is safely in the water.
  const PBURG_END = { lat: 40.6917, lng: -75.2022 }, PBURG_WALK = 600;
  function acrossDelaware(p) { return p.lng != null && +p.lng > -75.203; }
  function walkableFromEaston(p) { return !acrossDelaware(p) || metres(PBURG_END, { lat: +p.lat, lng: +p.lng }) <= PBURG_WALK; }
  // where the map goes for a neighborhood with nothing listed yet: the Free Bridge, both banks
  const AREA_CENTER = { pburg: [40.6914, -75.2032] };
  // the walk across: Centre Square, down Northampton St to Front St, over the Free Bridge to Union Square on the Jersey side
  const BRIDGE_WALK = [[40.6912, -75.2091], [40.6913, -75.2050], [40.6917, -75.2022]];
  const bridgeMin = () => Math.round(BRIDGE_WALK.slice(1).reduce((m, q, i) => m + metres({ lat: BRIDGE_WALK[i][0], lng: BRIDGE_WALK[i][1] }, { lat: q[0], lng: q[1] }), 0) * 1.2 / 80);
  const walkLine = () => `<p class="walk-note">${esc(T('Centre Square to Union Square, across the Free Bridge: about {n} minutes on foot.').replace('{n}', bridgeMin()))}</p>`;
  // Town > Businesses: one button that takes visitors across the river, on the map
  const bridgeButton = () => `<button class="mkt-btn bridge-btn" type="button" data-bridgewalk="1"><svg class="mb-logo" viewBox="0 0 48 48" aria-hidden="true"><path d="M4 30h40M8 30V22M40 30V22M8 22q16-14 32 0M16 30v-9M24 30v-11M32 30v-9M4 36q5-3 10 0t10 0 10 0 10 0" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg><span class="mb-txt"><span class="mb-k">${esc(T('Cross the Free Bridge'))}</span><span class="mb-t">${esc(T('Downtown P’burg is a {n}-minute walk').replace('{n}', bridgeMin()))}&nbsp;→</span></span></button>`;
  const inArea = p => S.area === 'all' || areaOf(p) === S.area;
  const areaChips = attr => `<div class="chips chips-wrap area-chips" role="group" aria-label="${esc(T('Neighborhood'))}">${AREAS.map(([k, l]) => `<button class="chip area-chip" type="button" ${attr}="${k}" aria-pressed="${S.area === k}">${esc(T(l))}</button>`).join('')}</div>`;
  const areaInvite = () => S.area !== 'all' && S.area !== 'downtown'
    ? `<p class="empty area-invite">${esc(T(AREA_NAME[S.area] + ' is new on Little Apple.'))} <a href="/join/#business">${esc(T('Own a business here? Get listed, free'))}&nbsp;→</a></p>${S.area === 'pburg' ? `${walkLine()}<div class="btns"><button class="tube-btn off" type="button" data-bridgewalk="1">${esc(T('See the walk on the map'))}</button></div>` : ''}` : '';

  function placeRow(p, offer) {
    const o = openState(p);
    const sub = (typeof offer === 'string' && offer) || (p.type === 'creative' && p.tags ? p.tags.join(' · ') : p.type === 'pro' && p.serves ? p.sub + ' · ' + T(p.serves) : p.sub + (p.price ? ' · ' + p.price : ''));
    const lit = !o || o.open;
    const sign = o ? (o.open ? '<span class="open-sign">OPEN</span>' : '<span class="closed-sign">CLOSED</span>') : '';
    const holNote = o && o.hol && o.open ? `<span class="hol-note">${esc(T('Check holiday hours'))}</span>` : '';
    return `<button class="row place" type="button" data-place="${esc(p.id)}">${plaque(p, lit)}
      <div style="min-width:0"><div class="row-title"${lit ? '' : ' style="color:var(--soft)"'}>${esc(p.name)}${isVerified(p) ? vBadge() : ''}</div><div class="row-sub">${walkTxt(p) ? `<span class="walk">${esc(walkTxt(p))}</span> · ` : ''}${areaOf(p) !== 'downtown' && S.area === 'all' ? `<span class="area-tag">${esc(T(AREA_NAME[areaOf(p)]))}</span> · ` : ''}${esc(sub)}${o && !o.open && typeof offer !== 'string' ? ' · ' + esc(o.txt) : ''}</div>${holNote}</div>
      <div class="row-end">${sign}${lateSign(p)}${bitesFor(p.id).length ? `<span class="bite-tag">${esc(T('Bite'))}</span>` : ''}${TO.businesses.some(b => b.place === p.id) ? takeoverTag : ''}${p.inMarket && !(S.tab === 'directory' && S.seg === 'market') ? marketTag : ''}${p.example ? '<span class="example">Example</span>' : ''}</div></button>`;
  }
  function guideCard(g) {
    const k = `<span class="k">${esc(g.who)} · ${g.stops.length} stops</span>`;
    const m = `<span class="m">${esc(g.time)}</span>`;
    let cls = 'enamel', t;
    if (g.style === 'day') { cls = 'tin'; t = `<span class="t script">${esc(g.title)}</span>`; }
    else if (g.style === 'warm') { cls = 'shoppe'; t = `<span class="t capsy">${esc(g.title)}</span>`; }
    else if (g.style === 'art') t = `<span class="t script glow-yellow">${wear(g.title)}</span>`;
    else t = `<span class="t script glow-pink">${wear(g.title)}</span>`;
    return `<button class="gcard ${cls}" type="button" data-guide="${esc(g.id)}">${k}${t}${m}</button>`;
  }
  const artistCard = (a, feature) => `<button class="artist${feature ? ' enamel feature' : ''}" type="button" data-artist="${esc(a.id)}">
      <div class="frame">${artistArt(a)}</div>
      <div style="min-width:0"><div class="who glow-pink">${wear(a.name)}${isVerified(a) ? vBadge() : ''}</div><div class="med">${esc(a.medium)}</div>
      ${feature ? `<p>${esc(a.bio)}</p>` : ''}${a.example ? '<span class="example" style="margin-top:6px">Example</span>' : ''}${a.source === 'ace' && !feature ? '<span class="ace-tag">ACE</span>' : ''}</div></button>`;

  /* ---------- takeovers ---------- */
  // Paid and traded spots, always labeled: a business each week, an artist each month, and seasons (Christmas) with vendor spots.
  let TO = { season: null, artist: null, business: null, businesses: [], featured: null, sponsor: null, slices: [], supporters: [], data: null };
  const mondayOf = ymd => addDays(ymd, -((dowOf(ymd) + 6) % 7));
  const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  // what's set in /admin/ (weekly takeovers, Business of the week, honors) sits on top of takeovers.json
  function withSpots(d, sp) {
    if (!sp) return d;
    const weeks = sp.weeks || {}, botw = sp.botw || {}, sun = w => addDays(w, 6);
    const businesses = [...Object.entries(weeks).flatMap(([w, ids]) => (ids || []).map(place => ({ weekOf: w, place, until: sun(w) }))),
      ...(d.businesses || []).filter(b => !(b.weekOf in weeks))];
    const featuredBusinesses = [...Object.entries(botw).filter(([, b]) => b && b.place).map(([w, b]) => ({ title: 'Business of the week', ...b, from: w, until: sun(w) })),
      ...(d.featuredBusinesses || []).filter(f => !(f.from && mondayOf(f.from) in botw))];
    const honors = { ...(d.honors || {}) };
    Object.entries(sp.honors || {}).forEach(([k, h]) => { if (h) honors[k] = h; else delete honors[k]; });
    return { ...d, businesses, featuredBusinesses, honors };
  }
  function pickTakeovers(data, keep) {
    const month = NOW.ymd.slice(0, 7), week = mondayOf(NOW.ymd);
    const season = (data.seasons || []).find(x => NOW.ymd >= x.start && NOW.ymd <= x.end && !(x.endAt && past(x.endAt))) || null;
    if (season) {
      // a vendor is a listed business (place) or a name of its own (a Winter Village hut, a maker without a shop)
      const ok = v => v && (P[v.place] || (!v.place && v.name)) && (!v.from || NOW.ymd >= v.from) && (!v.until || NOW.ymd <= v.until);
      season.vendorsLive = (season.vendors || []).filter(keep).filter(ok);
      season.vendorExamples = season.vendorsLive.length ? [] : (season.exampleVendors || []).map(v => ({ ...v, example: true }));
    }
    const artist = (data.artists || []).filter(keep).find(x => x.month === month && !(x.startAt && !past(x.startAt)) && artists.some(a => a.id === x.artist)) || null;
    // up to four businesses take over each week (businessesPerWeek)
    const businesses = (data.businesses || []).filter(keep).filter(x => (x.weekOf === week || (x.until && x.weekOf <= NOW.ymd && NOW.ymd <= x.until)) && P[x.place]).slice(0, data.businessesPerWeek || 4);
    const business = businesses[0] || null;
    const featured = (data.featuredBusinesses || []).filter(keep).find(x => P[x.place] && (!x.from || NOW.ymd >= x.from) && (!x.until || NOW.ymd <= x.until)) || null;
    // "Own a slice of the apple": sponsors in three tiers. One Whole Apple gets "Presented by" to itself; Slices share the
    // line under it (or the spot itself while there's no Whole Apple); everyone, Seeds included, is on the "Kept free by" list.
    const live = x => x && x.name && (!x.from || NOW.ymd >= x.from) && (!x.until || NOW.ymd <= x.until);
    const RANK = { apple: 0, slice: 1, seed: 2 };
    const supporters = [...(data.sponsors || []), ...(data.sponsor ? [{ tier: 'apple', ...data.sponsor }] : [])].filter(keep).filter(live)
      .map(x => ({ ...x, tier: RANK[x.tier] != null ? x.tier : 'seed' })).sort((a, b) => RANK[a.tier] - RANK[b.tier]);
    const sponsor = supporters.find(x => x.tier === 'apple') || null;
    const slices = supporters.filter(x => x.tier === 'slice').slice(0, (data.prices && data.prices.sponsorSlices) || 5);
    return { season, artist, business, businesses, featured, sponsor, slices, supporters, data };
  }
  const takeoverTag = '<span class="to-tag">Takeover</span>';
  // vendors inside the Easton Public Market ("inMarket": true in places.json) carry a little market tag
  const marketTag = `<span class="mkt-tag">${esc(T('Market'))}</span>`;
  const marketVendors = () => places.filter(p => p.inMarket).sort((a, b) => a.name.localeCompare(b.name));
  /* Verified: the business or creative sent (or confirmed) these details themselves through Get Listed, and they were
     approved in /admin/. Publishing stamps "listed" with the date; "verified" (a date) can also be set by hand. */
  const isVerified = x => !!(x && !x.example && (x.verified || x.listed));
  const vWhen = x => { const d = String(x.verified || x.listed || ''); const m = +d.slice(5, 7); return m ? `${MONTH_SHORT[m - 1]} ${d.slice(0, 4)}` : ''; };
  const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const vBadge = () => `<span class="vbadge" role="img" aria-label="${esc(T('Verified'))}" title="${esc(T('Verified'))}"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1l2.4 1.8 3 .1.9 2.9 2.3 1.9-1 2.8 1 2.8-2.3 1.9-.9 2.9-3 .1L10 19l-2.4-1.8-3-.1-.9-2.9L1.4 12.4l1-2.8-1-2.8 2.3-1.9.9-2.9 3-.1z" fill="#2F6FE8"/><path d="M6.2 10.3l2.5 2.5 5.1-5.3" fill="none" stroke="#fff" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg></span>`;
  const claimLink = (x, kind) => `/join/?claim=${encodeURIComponent(x.name)}#${kind}`;
  // winter pieces: Aerin's own vintage holiday collage stickers (img/winter). Sheet music and a snowflake on the season sign;
  // two hands dangle a disco-ball ornament and a gold star over the headliner card's corners, with a bow, a snowflake and a candy cane
  const WINTER_SIGN = '<span class="winter" aria-hidden="true"><img class="w-music" src="/img/winter/music.png" alt=""><img class="w-flake2" src="/img/winter/snowflake-b.png" alt=""></span>';
  const WINTER_CARD = '<span class="winter" aria-hidden="true"><img class="w-orn" src="/img/winter/hand-ornament.png" alt=""><img class="w-star" src="/img/winter/hand-star.png" alt=""><img class="w-bow" src="/img/winter/bow.png" alt=""><img class="w-flake" src="/img/winter/snowflake-a.png" alt=""></span>';
  // New Year's: the same collage as Christmas, re-dressed: sheet music behind, the disco ball hanging, a hand with a disco ornament and a hand with a gold star
  const NYE_SIGN = '<span class="winter nye-deco" aria-hidden="true"><img class="w-music" src="/img/winter/music.png" alt=""><img class="n-disco" src="/img/nye-disco.png" alt=""></span>';
  const NYE_CARD = '<span class="winter" aria-hidden="true"><img class="w-orn" src="/img/winter/hand-ornament.png" alt=""><img class="w-star" src="/img/winter/hand-star.png" alt=""></span>';
  function seasonBlock() {
    const z = TO.season; if (!z) return '';
    const banner = z.art && z.art.banner
      ? `<img class="season-art" src="${esc(z.art.banner)}" alt="${esc(z.art.alt || z.name)}">`
      : `<div class="season-sign"><div class="season-name">${wear(z.name, 9)}</div></div>`;
    const xmas = z.theme === 'christmas';
    // headliners take turns: each can carry from/until, a date ("2026-12-20") or a date and Easton time ("2026-12-20 17:00")
    const stamp = NOW.ymd + ' ' + String(Math.floor(NOW.min / 60)).padStart(2, '0') + ':' + String(NOW.min % 60).padStart(2, '0');
    const onNow = x => (!x.from || (x.from.length > 10 ? stamp >= x.from : NOW.ymd >= x.from)) && (!x.until || (x.until.length > 10 ? stamp < x.until : NOW.ymd <= x.until));
    const hls = (z.headliners || (z.headliner ? [z.headliner] : [])).filter(onNow);
    const card = (hl, i) => {
      const out = /^https?:/.test(hl.url || '');
      const foot = [hl.free ? '<span class="tag glow-teal">FREE</span>' : '', hl.hours ? `<span class="tag">${esc(hl.hours)}</span>` : ''].join('');
      return `<a class="takeover enamel headliner" href="${esc(hl.url || '#events')}"${out ? ' target="_blank" rel="noopener"' : ''}>${rivets}${xmas && !i ? WINTER_CARD : z.theme === 'nye' && !i ? NYE_CARD : ''}
        <span class="name glow-pink">${wear(hl.name)}</span>
        <span class="kind">${xmas ? 'Headliner · ' : ''}${esc(hl.when || '')}</span>
        <span class="offer">${esc(hl.desc || '')}</span>
        ${foot ? `<span class="foot">${foot}</span>` : ''}
      </a>`;
    };
    const head = hls.length ? `${xmas || z.theme === 'nye' ? '' : '<div class="sec">Headliner</div>'}${hls.map(card).join('')}` : '';
    // while the gift guide is on, the season sign is a button to it
    // while the gift guide is on, the season sign is a button to it; a season can also carry its own button (cta: label + url)
    const cta = giftsOn() ? { label: 'Gift ideas', url: '#gifts' } : z.cta && z.cta.url ? z.cta : null;
    const sign = cta ? `<a class="season-go" href="${esc(cta.url)}" aria-label="${esc(z.name)}: ${esc(T(cta.label))}">${banner}<span class="season-cta">${esc(T(cta.label))} →</span></a>` : banner;
    return `<section class="season season-${esc(z.theme || 'plain')}" aria-label="${esc(z.name)}">${xmas ? WINTER_SIGN : z.theme === 'nye' ? NYE_SIGN : ''}${sign}
      ${head}
    </section>`;
  }
  /* ---------- Gifts: the season's vendor spots, a screen of their own ---------- */
  // Each vendor (a paid season spot, see takeovers.json) gets a gift tag: a photo, a few gift ideas with prices, and
  // their holiday offer. The tab shows only while a season with "gifts" is on; its name comes from gifts.tab.
  const giftsOn = () => !!(TO.season && TO.season.gifts);
  // gifts.hidden keeps the tab out of the bar while it's being set up; littleappleeaston.com/#gifts still opens it
  const giftsTabShown = () => giftsOn() && !TO.season.gifts.hidden;
  const giftsTab = () => (TO.season && TO.season.gifts && TO.season.gifts.tab) || 'Gifts';
  const money = v => v == null || v === '' ? '' : /^\d+(\.\d+)?$/.test(String(v)) ? '$' + v : String(v);
  function giftSpot(v, i) {
    const p = v.place && !v.example ? P[v.place] : null, name = (p ? p.name : v.name) || '';
    const tel = p && telHref(p.phone), url = v.url || (p && p.url);
    const where = v.where || (p && p.addr) || '';
    return `<article class="gift-spot" style="--tilt:${i % 2 ? .6 : -.6}deg">
      <img class="gs-tape" src="/img/tape/tape${[3, 5, 2, 4][i % 4]}.png" alt="" aria-hidden="true">
      ${v.img ? `<div class="gs-photo"><img src="${esc(v.img)}" alt="${esc(v.imgAlt || name)}" loading="lazy"></div>` : ''}
      <div class="gs-body">
        <div class="gs-top"><h3 class="gs-name">${esc(name)}</h3>${v.example ? '<span class="example">Example</span>' : '<span class="to-tag">Paid spot</span>'}</div>
        ${v.blurb || where ? `<p class="gs-blurb">${esc(v.blurb || '')}${v.blurb && where ? ' · ' : ''}${where ? `<span class="gs-where">${esc(where)}</span>` : ''}</p>` : ''}
        ${(v.ideas || []).length ? `<div class="gs-sec">${esc(T('Gift ideas'))}</div>
        <ul class="gs-ideas">${v.ideas.slice(0, 5).map(x => `<li><span class="gi-name">${esc(x.name)}${x.note ? `<small>${esc(x.note)}</small>` : ''}</span><span class="gi-dots" aria-hidden="true"></span><span class="gi-price">${esc(money(x.price))}</span></li>`).join('')}</ul>` : ''}
        ${v.offer ? `<div class="gs-offer"><span class="gso-k">${esc(T('Holiday offer'))}</span><span class="gso-t">${esc(v.offer)}</span>${v.offerFine ? `<span class="gso-fine">${esc(v.offerFine)}</span>` : ''}</div>` : ''}
        ${p || url ? `<div class="btns gs-btns">
          ${p ? `<button class="tube-btn" type="button" data-place="${esc(p.id)}">${esc(T('See the shop'))}</button>` : ''}
          ${url ? `<a class="tube-btn${p ? ' off' : ''}" href="${esc(url)}" target="_blank" rel="noopener"${p ? ` data-pk="web" data-pl="${esc(p.id)}"` : ''}>${esc(T('Shop online'))}</a>` : ''}
          ${tel ? `<a class="tube-btn off" href="${tel}" data-call="${esc(p.id)}">${esc(T('Call'))}</a>` : ''}
        </div>` : ''}
      </div>
    </article>`;
  }
  // Aerin's collage stickers, tucked into the gaps between the gift tags (two to a gap, at the edges), so they
  // never sit on a shop's words however many vendors there are
  const sticker = (src, cls) => `<img class="gd ${cls}" src="${src}" alt="" loading="lazy">`;
  const GIFT_DECO = [
    sticker('/img/gifts/tree.webp', 'gd-l gd-tree') + sticker('/img/winter/snowflake-a.png', 'gd-r gd-flake'),
    sticker('/img/winter/candycane.png', 'gd-l gd-cane') + sticker('/img/gifts/disco.webp', 'gd-r gd-disco'),
    sticker('/img/winter/music.png', 'gd-l gd-music') + sticker('/img/gifts/hand-ball.webp', 'gd-r gd-hand'),
    sticker('/img/gifts/gift.webp', 'gd-l gd-gift') + sticker('/img/winter/hand-star.png', 'gd-r gd-star'),
  ].map(x => `<div class="gift-deco" aria-hidden="true">${x}</div>`);
  function giftsScreen() {
    const z = TO.season; if (!giftsOn()) return today();
    const g = z.gifts, list = z.vendorsLive.length ? z.vendorsLive : z.vendorExamples;
    const left = Math.max(0, (z.vendorSpots || 0) - z.vendorsLive.length);
    const xmas = z.theme === 'christmas';
    return `<section class="gifts">
      ${xmas ? '<span class="winter" aria-hidden="true"><img class="w-orn" src="/img/winter/hand-ornament.png" alt=""><img class="w-flake2" src="/img/winter/snowflake-b.png" alt=""></span>' : ''}
      <h2 class="title glow-pink">${wear(g.title || giftsTab())}</h2>
      <p class="subtitle">${esc(g.intro || T('Holiday gift ideas from downtown Easton, and a little something for shopping local'))}</p>
      ${list.length ? `<div class="gift-list">${xmas ? GIFT_DECO[3] : ''}${list.map((v, i) => giftSpot(v, i) + (xmas ? GIFT_DECO[i % GIFT_DECO.length] : '')).join('')}</div>`
        : `<p class="empty">${esc(T('The first gift ideas are on their way.'))}</p>`}
      ${left ? `<a class="gifts-join" href="/takeovers/#vendor"><span class="gj-k">${esc(T('Own a shop or make things?'))}</span><span class="gj-t">${esc(T('Get your gift ideas in here'))} →</span><span class="gj-n">${esc(T('{n} spots left this season').replace('{n}', left))}</span></a>` : ''}
    </section>`;
  }
  /* ---------- Event tabs: New Year's Eve, Easton Restaurant Week (site/data/offers.json) ---------- */
  // Businesses send their offerings on /offerings/; approved ones come in with /api/listings as "offers".
  // A campaign's tab sits after Events from tabFrom to tabUntil, in the spot the Gifts tab uses; #<hash> opens it any day.
  let CAMPS = [], OFFERS = [];
  const campTab = () => CAMPS.find(c => c.tabFrom && NOW.ymd >= c.tabFrom && NOW.ymd <= (c.tabUntil || c.tabFrom) && !(c.tabUntilAt && past(c.tabUntilAt))) || null;
  const campOf = id => CAMPS.find(c => c.id === id) || null;
  const OFFER_KIND = { dinner: 'Dinner', prixfixe: 'Prix fixe', party: 'Party', music: 'Live music', toast: 'Midnight toast', family: 'Family-friendly', brunch: 'Brunch', other: '' };
  const OFFER_MEAL = { lunch: 'Lunch', dinner: 'Dinner', brunch: 'Brunch', takeout: 'Takeout' };
  const OFFER_DIET = { vegetarian: 'Vegetarian options', vegan: 'Vegan options', glutenfree: 'Gluten-free options' };
  const OFFER_BOOK = { required: 'Reservations required', recommended: 'Reservations recommended', walkin: 'Walk-ins welcome' };
  function offerCard(o, i) {
    const p = o.place ? P[o.place] : null, name = p ? p.name : o.name;
    const es = !!(window.I18N && I18N.lang === 'es'), oTitle = (es && o.title_es) || o.title, oDetails = (es && o.details_es) || o.details, oPrice = (es && o.price_es) || o.price;
    const day = o.date ? new Date(o.date + 'T12:00:00').toLocaleDateString(S.lang === 'es' ? 'es-US' : 'en-US', { weekday: 'short', month: 'short', day: 'numeric' }) : '';
    const from = hm(o.from), to = hm(o.to);
    const when = [day, from != null ? fmt(from) + (to != null ? '–' + fmt(to) : '') : ''].filter(Boolean).join(' · ');
    const tags = [...(o.kinds || []).map(k => OFFER_KIND[k]), ...(o.meals || []).map(k => OFFER_MEAL[k]), o.ages === '21' ? '21+' : o.ages === 'all' ? 'All ages' : ''].filter(Boolean);
    const tel = telHref(o.phone || (p && p.phone));
    return `<article class="offer-card enamel" style="--tilt:${i % 2 ? .5 : -.5}deg">
      <div class="oc-place">${esc(name)}</div>
      <h3 class="oc-title">${esc(oTitle)}</h3>
      ${when || oPrice ? `<p class="oc-when">${esc(when)}${when && oPrice ? ' · ' : ''}${oPrice ? `<b>${esc(oPrice)}</b>` : ''}</p>` : ''}
      ${tags.length ? `<div class="oc-tags">${tags.map(t => `<span>${esc(T(t))}</span>`).join('')}</div>` : ''}
      ${o.menu ? `<p class="oc-menu">${esc(o.menu)}</p>` : ''}
      ${oDetails ? `<p class="oc-details">${esc(oDetails)}</p>` : ''}
      ${(o.diet || []).length || o.booking ? `<p class="oc-fine">${[...(o.diet || []).map(d => T(OFFER_DIET[d])), o.booking ? T(OFFER_BOOK[o.booking]) : ''].filter(Boolean).map(esc).join(' · ')}</p>` : ''}
      <div class="btns oc-btns">
        ${o.link ? `<a class="tube-btn" href="${esc(o.link)}" target="_blank" rel="noopener"${p ? ` data-pk="web" data-pl="${esc(p.id)}"` : ''}>${esc(T(o.kinds && o.kinds.includes('party') ? 'Tickets' : 'Book'))}</a>` : ''}
        ${o.menuLink ? `<a class="tube-btn off" href="${esc(o.menuLink)}" target="_blank" rel="noopener">${esc(T('Menu'))}</a>` : ''}
        ${tel ? `<a class="tube-btn off" href="${tel}"${p ? ` data-call="${esc(p.id)}"` : ''}>${esc(T('Call'))}</a>` : ''}
        ${p ? `<button class="tube-btn off" type="button" data-place="${esc(p.id)}">${esc(T('See the place'))}</button>` : ''}
        ${(p && nyeFrame(p.id)) || nyeOfferFrame(o.id) ? `<button class="tube-btn" type="button" data-polaroid-offer="${esc(o.id)}">${esc(T('Make a New Year’s Polaroid'))}</button>` : ''}
        ${o.date && o.date >= NOW.ymd ? `<button class="tube-btn${planOffers.has(o.id) ? '' : ' off'}" type="button" data-offerplan="${esc(o.id)}">${esc(T(planOffers.has(o.id) ? 'Take off my plan' : 'Add to my plan'))}</button>` : ''}
      </div>
    </article>`;
  }
  // New Year's Eve strip under the season on Today: asks downtown spots to add their NYE plans (offers.json, kind "nye")
  // Shows while sign-ups are open, through the night itself; once plans are approved it also opens the NYE screen.
  function nyeStrip() {
    const c = CAMPS.find(x => x.kind === 'nye' && x.signups && (!x.date || NOW.ymd <= x.date)); if (!c) return '';
    const n = OFFERS.filter(o => o.campaign === c.id).length;
    return `<section class="nye-strip" aria-label="${esc(T('New Year\'s Eve'))}">
      <span class="nye-hang" aria-hidden="true"><img src="/img/nye-disco.png" alt=""></span>
      <div class="nye-k">${esc(T('New Year\'s Eve downtown'))}</div>
      <p class="nye-t">${esc(T('Hosting a dinner, a party, live music or a midnight toast? Add it to Little Apple so people can find it.'))}</p>
      <div class="nye-btns"><a class="nye-go" href="/offerings/#${esc(c.hash)}">${esc(T('Add your New Year\'s Eve plans'))} →</a><span class="nye-free">${esc(T('Free'))}</span>${n ? `<a class="nye-see" href="#${esc(c.hash)}">${esc(T('See the plans'))}</a>` : ''}</div>
    </section>`;
  }
  // on Today, the day before and the day of: every New Year's Eve plan at a glance, each one opening the NYE tab
  function nyeTonight() {
    const ny = CAMPS.find(x => x.kind === 'nye' && x.date && addDays(x.date, 1) === NOW.ymd);
    if (ny && past(NYE_OFF)) {
      if (past(CONTEST_END)) return '';
      const parties = OFFERS.filter(o => o.campaign === ny.id && ((o.place && P[o.place] && nyeFrame(o.place)) || nyeOfferFrame(o.id)));
      if (!parties.length) return '';
      return `<section class="nye-tonight nye-contest" aria-label="${esc(T('New Year\'s Polaroid Contest'))}">
      <div class="nye-k">${esc(T('New Year\'s Polaroid Contest'))}</div>
      <p class="nyt-sub">${esc(T('Took pictures last night? Pick your party\'s frame and make your Polaroid. Post it, tag the spot and @littleappleeaston. A random winner gets a $25 gift card to Farmstand in the Easton Public Market, picked at 6pm today.'))}</p>
      <div class="nyc-grid">${parties.map(o => { const pl = o.place ? P[o.place] : null;
        const fr = (o.place && nyeFrame(o.place)) || nyeOfferFrame(o.id), th = fr && fr.src ? fr.src.replace('/polaroid/', '/polaroid/thumbs/').replace(/\.png$/, '.jpg') : '/img/nye-disco-apple.png';
        return `<button class="nyc-pick" type="button" data-polaroid-offer="${esc(o.id)}"><img src="${esc(th)}" alt="" loading="lazy"><span>${esc(fr && fr.where || (pl ? pl.name : o.name || o.title))}</span></button>`; }).join('')}</div>
    </section>`;
    }
    if (ny) return `<section class="nye-tonight nye-hny" aria-label="${esc(T('Happy New Year'))}">
      <span class="nyt-hang" aria-hidden="true"><img src="/img/nye-disco-apple.png" alt=""></span>
      <div class="nye-k">${esc(T('Happy New Year, Easton!'))}</div>
      <p class="nyt-sub">${esc(T('Thanks for spending the year downtown with us. Make a New Year\'s Polaroid from last night before the frames go away.'))}</p>
      <a class="nye-go" href="#${esc(ny.hash)}">${esc(T('Make a New Year\'s Polaroid'))} →</a>
    </section>`;
    const c = CAMPS.find(x => x.kind === 'nye' && x.date && (x.date === NOW.ymd || x.date === addDays(NOW.ymd, 1))); if (!c) return '';
    const list = OFFERS.filter(o => o.campaign === c.id && (!o.date || o.date === c.date)).sort((a, b) => (hm(a.from) ?? 9999) - (hm(b.from) ?? 9999) || String(a.title).localeCompare(String(b.title)));
    if (!list.length) return '';
    const when = c.date === NOW.ymd ? 'Tonight' : 'Tomorrow';
    return `<section class="nye-tonight" aria-label="${esc(T('New Year\'s Eve'))}">
      <span class="nyt-hang" aria-hidden="true"><img src="/img/nye-disco-apple.png" alt=""></span>
      <div class="nye-k">${esc(T(when))}: ${esc(T('New Year\'s Eve'))}</div>
      ${nyBig()}
      <div class="nyt-list">${list.map(o => { const p = o.place ? P[o.place] : null, from = hm(o.from);
        return `<button class="nyt-row" type="button" data-tab="offers" data-camp="${esc(c.id)}"><span class="nyt-time">${from != null ? esc(fmt(from)) : ''}</span>${p && p.logo ? `<img class="nyt-logo" src="${esc(p.logo)}" alt="">` : '<span class="nyt-logo nyt-dot"></span>'}<span class="nyt-txt"><b>${esc((S.lang === 'es' && o.title_es) || o.title)}</b><small>${esc(p ? p.name : o.name || '')}${o.price ? ' · ' + esc((S.lang === 'es' && o.price_es) || o.price) : ''}</small></span></button>`; }).join('')}</div>
      <a class="nye-go" href="#${esc(c.hash)}">${esc(T('See every plan'))} →</a>
    </section>`;
  }
  // Countdown to 2027, by the phone's own clock: a big one on Today's New Year's Eve block and a slim bar under the
  // top bar on every screen. The digits just change each second (no blinking). At midnight both say Happy New Year.
  const NY_AT = new Date(2027, 0, 1, 0, 0, 0), NY_END = new Date(2027, 0, 2, 0, 0, 0);
  const p2 = n => String(n).padStart(2, '0');
  function nyParts() { const ms = NY_AT - Date.now(); if (ms <= 0) return null; const t = Math.ceil(ms / 1000);
    return { d: Math.floor(t / 86400), h: Math.floor(t % 86400 / 3600), m: Math.floor(t % 3600 / 60), s: t % 60 }; }
  function nyBig() {
    const q = nyParts();
    if (!q) return `<div class="nyc nyc-done" id="nyc"><span class="nyc-hny">${esc(T('Happy New Year!'))}</span><span class="nyc-yr">2027</span></div>`;
    const box = (v, l) => `<span class="nyc-u"><b>${v}</b><small>${esc(T(l))}</small></span>`;
    const h = q.d * 24 + q.h;
    return `<div class="nyc" id="nyc" role="timer" aria-label="${esc(T('Countdown to 2027'))}"><span class="nyc-k">${esc(T('Countdown to'))} <em>2027</em></span>
      <span class="nyc-row">${box(p2(h), 'hours')}<i>:</i>${box(p2(q.m), 'min')}<i>:</i>${box(p2(q.s), 'sec')}</span></div>`;
  }
  function nyBar() {
    const n = new Date(); if (!(TO.season && TO.season.theme === 'nye') || n >= NY_END || past(NYE_OFF)) return '';
    const q = nyParts();
    return q ? `<span class="nyb-k">${esc(T('2027 in'))}</span> <b>${p2(q.d * 24 + q.h)}:${p2(q.m)}:${p2(q.s)}</b>` : `<b>${esc(T('Happy New Year!'))}</b> <span class="nyb-k">${esc(T('Welcome to 2027'))}</span>`;
  }
  function nyTick() {
    const big = document.getElementById('nyc'); if (big) { const was = big.classList.contains('nyc-done'); const html = nyBig(); if (!was || !nyParts()) big.outerHTML = html; }
    let bar = document.getElementById('nyebar'); const txt = nyBar();
    if (!txt) { if (bar) bar.remove(); return; }
    if (!bar) { const hd = document.querySelector('.appbar'); if (!hd) return; bar = document.createElement('a'); bar.id = 'nyebar'; bar.className = 'nye-bar'; bar.href = '#nye'; bar.setAttribute('aria-label', T('Countdown to 2027. See the New Year\'s Eve plans')); hd.after(bar); }
    if (bar.dataset.t !== txt) { bar.innerHTML = '<img src="/img/nye-disco-apple.png" alt="" aria-hidden="true">' + txt; bar.dataset.t = txt; }
  }
  setInterval(nyTick, 1000);
  const SWITCHES = [NYE_OFF, '2027-01-01 12:00', CONTEST_END], loadedAt = nowAt(); let needReload = false;
  const switchCheck = () => { if (!needReload && SWITCHES.some(x => loadedAt < x && past(x))) needReload = true;
    if (needReload && document.visibilityState === 'visible' && !$('#sheetroot').innerHTML) location.reload(); };
  setInterval(switchCheck, 30000); document.addEventListener('visibilitychange', switchCheck);
  function offersScreen() {
    const c = campOf(S.camp); if (!c) return today();
    const list = OFFERS.filter(o => o.campaign === c.id).sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')) || (hm(a.from) ?? 9999) - (hm(b.from) ?? 9999) || String(a.title).localeCompare(String(b.title)));
    const nye = c.kind === 'nye';
    return `<section class="offers">
      <h2 class="title glow-pink">${wear(c.title)}</h2>
      ${c.dates ? `<p class="offers-dates">${esc(c.dates)}</p>` : ''}
      <p class="subtitle">${esc(T(c.intro || ''))}</p>
      ${list.length ? `<div class="offer-list">${list.map(offerCard).join('')}</div>`
        : `<p class="empty">${esc(T(nye ? 'The first New Year\'s Eve plans are on their way.' : 'The first Restaurant Week menus are on their way.'))}</p>`}
      <a class="gifts-join" href="/offerings/#${esc(c.hash)}"><span class="gj-k">${esc(T('Own a downtown spot?'))}</span><span class="gj-t">${esc(T(nye ? 'Add your New Year\'s Eve plans' : 'Add your Restaurant Week menu'))} →</span><span class="gj-n">${esc(T('Free'))}</span></a>
      ${c.url ? `<div class="btns offers-site"><a class="tube-btn" href="${esc(c.url)}" target="_blank" rel="noopener">${esc(T(nye ? 'The official site' : 'All menus on the Restaurant Week site'))} →</a></div>` : ''}
      ${c.kind === 'rw' ? `<p class="offers-fine">${esc(T('Little Apple isn\'t the organizer of Easton Restaurant Week.'))}</p>` : ''}
    </section>`;
  }
  /* ---------- Small Bites: happy hours and daily specials (type 'happy' / 'special'), plus the older show-the-app deals (no type) ---------- */
  // a happy hour or special is open to everyone: no coupon clock, no per-phone limit. Only a deal (no type) asks to be shown at the counter.
  const BITE_KIND = { happy: 'Happy hour', special: 'Daily special' };
  const biteKind = b => BITE_KIND[b.type] || 'Small Bite';
  const isDeal = b => !BITE_KIND[b.type];
  let bites = [], notes = [], MOVED = {};
  const hm = t => { const m = String(t || '').match(/^(\d{1,2}):(\d{2})/); return m ? +m[1] * 60 + +m[2] : null; };
  // when a bite can be used today: null if not today, else { now, from, to }.
  // Hours can run past midnight (from 21:00 to 01:00): the early hours belong to the day before.
  const ymdShift = (ymd, n) => { const x = new Date(ymd + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  const biteDayOK = (b, ymd, dow) => !(b.start && ymd < b.start) && !(b.end && ymd > b.end) && !(b.days && b.days.length && !b.days.includes(DAYS[dow]));
  function biteToday(b) {
    const from = hm(b.from) ?? 0, to = hm(b.to) ?? 1440;
    if (hm(b.from) != null && hm(b.to) != null && to < from) {
      if (NOW.min < to && biteDayOK(b, ymdShift(NOW.ymd, -1), (NOW.dow + 6) % 7)) return { now: true, from: 0, to };
      return biteDayOK(b, NOW.ymd, NOW.dow) ? { now: NOW.min >= from, from, to: 1440 } : null;
    }
    if (!biteDayOK(b, NOW.ymd, NOW.dow) || NOW.min >= to) return null;
    return { now: NOW.min >= from, from, to };
  }
  function biteDays(b) {
    const d = b.days || [];
    if (!d.length || d.length === 7) return T('Every day');
    const k = [...d].sort((x, y) => DAYS.indexOf(x) - DAYS.indexOf(y)).join(',');
    if (k === 'mon,tue,wed,thu,fri') return T('Weekdays');
    if (k === 'sun,sat') return T('Weekends');
    return d.map(x => T(x[0].toUpperCase() + x.slice(1))).join(', ');
  }
  function biteHours(b) {
    const from = hm(b.from), to = hm(b.to);
    if (from != null && to != null) return fmt(from) + '–' + fmt(to);
    if (from != null) return T('from') + ' ' + fmt(from);
    if (to != null) return T('until') + ' ' + fmt(to);
    return '';
  }
  function biteNext(b) {
    for (let i = 1; i <= 7; i++) { const ymd = addDays(NOW.ymd, i); if (biteDayOK(b, ymd, dowOf(ymd))) return { i, ymd, from: hm(b.from) ?? 0 }; }
    return null;
  }
  function biteWhen(b) {
    const t = biteToday(b), to = hm(b.to), hours = biteHours(b) ? ' · ' + biteHours(b) : '';
    if (t && t.now) return T(isDeal(b) ? 'Good now' : 'On now') + (to != null ? ' · ' + T('until') + ' ' + fmt(to) : '');
    if (t) return T('Later today') + ' · ' + T('from') + ' ' + fmt(t.from);
    const nx = biteNext(b);
    if (nx) return (nx.i === 1 ? T('Tomorrow') : T(DAYS[dowOf(nx.ymd)][0].toUpperCase() + DAYS[dowOf(nx.ymd)].slice(1))) + (biteHours(b) ? ' · ' + biteHours(b) : ' · ' + T('All day'));
    if (b.start && NOW.ymd < b.start) return T('Starts') + ' ' + esc(dayLabel(b.start).replace(/ · .*/, '')) + hours;
    return biteDays(b) + hours;
  }
  const bitesFor = id => bites.filter(b => b.place === id && !b.example);
  const biteName = b => (P[b.place] && !b.example ? P[b.place].name : b.name) || '';
  const biteRank = b => { const t = biteToday(b); return (t ? (t.now ? 0 : 1) : 2) - (tkOf(b.place) ? .5 : 0); };
  function biteTicket(b, withName = true) {
    // an example is a faded "ghost" ticket: plainly not a real business, and a way to add yours
    if (b.example) return `<a class="bite-ticket ghost" href="/bites/">
      <span class="bt-stamp">${esc(T('Example'))}</span>
      ${withName ? `<span class="bt-name">${esc(biteName(b))}</span>` : ''}
      ${BITE_KIND[b.type] ? `<span class="bt-kind">${esc(T(biteKind(b)))}</span>` : ''}
      <span class="bt-offer${b.offer.length > 36 ? ' long' : ''}">${esc(b.offer)}</span>
      <span class="bt-when">${esc([biteDays(b), biteHours(b)].filter(Boolean).join(' · '))}</span>
      <span class="bt-use">${esc(T('Add yours'))} →</span></a>`;
    const t = biteToday(b), tk = tkOf(b.place), tp = tk && P[tk.place], tkPic = tk && (tk.photos || []).find(x => x && x.img);
    // a takeover's special gets their photo across the top, their logo, their color and a takeover ribbon
    const brand = tk && tp ? `<span class="bt-brand">${tkPic ? `<img class="bt-pic" src="${esc(tkPic.img)}" alt="${esc(tkPic.alt || '')}" loading="lazy">` : ''}${tp.logo ? `<img class="bt-logo" src="${esc(tp.logo)}" alt="${esc(tp.name)} logo">` : ''}<span class="bt-ribbon">${esc(T('This week’s takeover'))}</span></span>` : '';
    return `<button class="bite-ticket${t && t.now ? '' : ' later'}${brand ? ' tk-brand' : ''}" type="button" data-bite="${esc(b.id)}"${brand ? tkStyle(tk) : ''}>${brand}
      ${withName ? `<span class="bt-name">${esc(biteName(b))}${b.example ? ' <span class="example">Example</span>' : ''}</span>` : ''}
      ${BITE_KIND[b.type] ? `<span class="bt-kind">${esc(T(biteKind(b)))}</span>` : ''}
      <span class="bt-offer${b.offer.length > 36 ? ' long' : ''}">${esc(b.offer)}</span>
      <span class="bt-when">${biteWhen(b)}</span>
      <span class="bt-use">${esc(T(isDeal(b) && t && t.now ? 'Tap at the counter' : 'See the details'))} →</span></button>`;
  }
  // the home screen: what's on right now, then later today, then the rest of the week in the order they come up
  const BITE_SHOW = { now: 6, later: 4, next: 4 };
  /* ---------- Guess the Spot: one close-up of a downtown place a day (site/data/spots.json) ----------
     Four guesses. Each miss zooms the photo out a step; the last step is the whole photo. What you've played
     stays on this phone only: today's guesses and your streak of days in a row. */
  let SPOTS = null;
  const SPOT_ZOOM = [5, 3.2, 2, 1], SPOT_TRIES = 4;
  function spotToday() {
    if (!SPOTS || !Array.isArray(SPOTS.days)) return null;
    const days = SPOTS.days.filter(d => d && P[d.place] && d.img);
    if (!days.length) return null;
    const n = Math.round((ymdDate(NOW.ymd) - ymdDate(SPOTS.start || NOW.ymd)) / 864e5);
    return n < 0 ? null : days[n % days.length];
  }
  // the directory can hold the same business twice ("Porters' Pub" and "Porters' Pub & Restaurant"): either one is right
  const spotNorm = x => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim().replace(/^the /, '');
  function spotRight(id, sp) {
    if (id === sp.place) return true;
    const a = P[id], b = P[sp.place]; if (!a || !b) return false;
    const na = spotNorm(a.name), nb = spotNorm(b.name);
    return na === nb || na.startsWith(nb + ' ') || nb.startsWith(na + ' ');
  }
  function spotLog() { try { return JSON.parse(localStorage.getItem('confluence-spot')) || {}; } catch (e) { return {}; } }
  function spotSave(x) { try { localStorage.setItem('confluence-spot', JSON.stringify(x)); } catch (e) {} }
  function spotState() {
    const log = spotLog(), day = (log.days || {})[NOW.ymd] || { g: [] };
    const sp = spotToday(), won = !!(sp && day.g.some(id => spotRight(id, sp))), lost = !won && day.g.length >= SPOT_TRIES;
    // the streak counts days in a row you got it, up to today (or yesterday, while today is still to play)
    let streak = 0, d = won ? NOW.ymd : addDays(NOW.ymd, -1);
    while ((log.days || {})[d] && (log.days[d].won)) { streak++; d = addDays(d, -1); }
    return { sp, g: day.g, won, lost, done: won || lost, streak };
  }
  const spotPhoto = (sp, step, cls = '') => `<div class="spot-photo ${cls}"><img src="${esc(sp.img)}" alt="${esc(T('A close-up of a downtown spot'))}" style="transform-origin:${sp.x * 100}% ${sp.y * 100}%;transform:scale(${SPOT_ZOOM[Math.min(step, SPOT_ZOOM.length - 1)]})"></div>`;
  function spotBlock() {
    const s = spotState(); if (!s.sp) return '';
    const line = s.won ? `${T('You got it in')} ${s.g.length}. ${T('New one tomorrow.')}` : s.lost ? T('This one got you. New one tomorrow.') : T("Today's close-up. Can you name the spot?");
    return `<div class="sec">${esc(T('Guess the Spot'))}<span class="new-stamp">${esc(T('NEW!'))}</span></div>
      <button class="spot-card enamel" type="button" id="spotbtn">${spotPhoto(s.sp, s.done ? 9 : s.g.length)}
        <span class="spot-txt"><b>${esc(s.done ? P[s.sp.place].name : T('Where in Easton?'))}</b><span>${esc(line)}</span>
        ${s.streak > 1 ? `<span class="spot-streak">${esc(T('Streak'))}: ${s.streak} ${esc(T('days'))}</span>` : ''}
        <span class="spot-go">${esc(s.done ? T('See it') : s.g.length ? T('Keep guessing') : T('Play'))} →</span></span></button>`;
  }
  function spotSheet(q = '') {
    const s = spotState(); if (!s.sp) return;
    const p = P[s.sp.place], left = SPOT_TRIES - s.g.length;
    const misses = s.g.filter(id => !spotRight(id, s.sp)).map(id => `<li>${esc(P[id] ? P[id].name : id)}</li>`).join('');
    const body = s.done
      ? `<div class="spot-result ${s.won ? 'won' : ''}"><div class="spot-k">${esc(s.won ? T('You got it!') : T('It was'))}</div>
          <h2 class="title glow-pink" style="margin:4px 0 2px">${wear(p.name)}</h2>
          <p class="spot-p">${esc(s.won ? `${T('In')} ${s.g.length} ${s.g.length === 1 ? T('guess') : T('guesses')}.` : T('Better luck tomorrow.'))}${s.streak > 1 ? ` ${esc(T('Streak'))}: ${s.streak} ${esc(T('days'))}.` : ''} ${esc(T('A new spot shows up every day.'))}</p></div>
          <div class="btns"><button class="tube-btn wide" type="button" data-place="${esc(p.id)}">${esc(T('See'))} ${esc(p.name)}</button>
          <button class="tube-btn off" type="button" id="spotshare">${esc(T('Share it'))}</button></div>`
      : `<p class="spot-p">${esc(left === SPOT_TRIES ? T('Name this downtown spot. Every miss zooms out a little.') : `${left} ${left === 1 ? T('guess left') : T('guesses left')}. ${T('Zoomed out a little.')}`)}</p>
          ${misses ? `<ul class="spot-miss">${misses}</ul>` : ''}
          <input id="spot-q" class="spot-q" type="search" autocomplete="off" enterkeyhint="search" placeholder="${esc(T('Type a business name'))}" value="${esc(q)}">
          <div class="spot-opts" id="spot-opts">${spotOpts(q, s)}</div>`;
    sheet(`<div class="spot-k">${esc(T('Guess the Spot'))}</div><h2 class="title glow-pink" style="margin:6px 0 12px">${wear(T('Where in Easton?'))}</h2>
      ${spotPhoto(s.sp, s.done ? 9 : s.g.length, 'big')}${body}`);
    const i = $('#spot-q'); if (i) i.addEventListener('focus', () => setTimeout(() => i.scrollIntoView({ block: 'start', behavior: 'smooth' }), 350));
  }
  function spotOpts(q, s) {
    const norm = spotNorm, v = norm(q); if (v.length < 2) return '';
    const hits = places.filter(p => !p.example && !s.g.includes(p.id) && (` ${norm(p.name)}`).includes(' ' + v)).slice(0, 6);
    return hits.length ? hits.map(p => `<button class="spot-opt" type="button" data-spotguess="${esc(p.id)}">${esc(p.name)}</button>`).join('') : `<p class="spot-none">${esc(T('No spot by that name. Try another word.'))}</p>`;
  }
  function spotGuess(id) {
    const s = spotState(); if (!s.sp || s.done || s.g.includes(id)) return;
    const log = spotLog(); log.days = log.days || {};
    const g = [...s.g, id], won = spotRight(id, s.sp);
    log.days[NOW.ymd] = { g, won };
    // keep a couple of months on the phone, no more
    Object.keys(log.days).sort().slice(0, -60).forEach(k => delete log.days[k]);
    spotSave(log);
    if (won || g.length >= SPOT_TRIES) track({ k: 'spot', id: s.sp.place });
    spotSheet(); if (S.tab === 'today') render(true);
  }
  function spotShare() {
    const s = spotState(); if (!s.sp || !s.done) return;
    const text = s.won ? `${T('I got today\'s Easton spot in')} ${s.g.length} ${s.g.length === 1 ? T('guess') : T('guesses')}. ${T('Can you?')}` : `${T('Today\'s Easton spot got me. Can you get it?')}`;
    const url = 'https://littleappleeaston.com/#spot';
    if (navigator.share) navigator.share({ title: 'Guess the Spot', text, url }).catch(() => {});
    else if (navigator.clipboard) navigator.clipboard.writeText(text + ' ' + url).then(() => { const b = $('#spotshare'); if (b) b.textContent = T('Copied'); }).catch(() => {});
  }

  /* ---------- Games: the Easton crossword (site/data/crosswords.json) ----------
     Tap a square, type with the phone's keyboard. Tap the same square again to switch across/down.
     Progress stays on this phone. Solving one shows the fun facts behind its answers. */
  let XWS = null, XW = null;
  const xwKey = id => 'confluence-xw-' + id;
  function xwLoad(id) { try { return JSON.parse(localStorage.getItem(xwKey(id))) || {}; } catch (e) { return {}; } }
  function xwSave() { if (!XW) return; try { localStorage.setItem(xwKey(XW.p.id), JSON.stringify({ fill: XW.fill, solved: XW.solved, helped: XW.helped })); } catch (e) {} }
  const xwCells = w => [...w.ans].map((ch, i) => w.dir === 'A' ? [w.r, w.c + i, ch] : [w.r + i, w.c, ch]);
  function xwOpen(id) {
    const p = (XWS || []).find(x => x.id === id); if (!p) return;
    const ans = {}, nums = {};
    p.words.forEach(w => { xwCells(w).forEach(([r, c, ch]) => { ans[r + ',' + c] = ch; }); nums[w.r + ',' + w.c] = w.n; });
    const saved = xwLoad(id), first = p.words[0];
    XW = { p, ans, nums, fill: saved.fill || {}, solved: !!saved.solved, helped: !!saved.helped, wrong: new Set(), r: first.r, c: first.c, dir: first.dir };
    track({ k: 'xw', id: 'open-' + id });
    go('games', { xw: id });
  }
  const xwWordAt = (r, c, dir) => XW.p.words.find(w => w.dir === dir && xwCells(w).some(([y, x]) => y === r && x === c));
  function xwWord() { return xwWordAt(XW.r, XW.c, XW.dir) || xwWordAt(XW.r, XW.c, XW.dir === 'A' ? 'D' : 'A'); }
  function xwDraw() {
    if (!XW || S.tab !== 'games' || !$('#xw-grid')) return;
    const w = xwWord(); if (w) XW.dir = w.dir;
    const inWord = new Set(w ? xwCells(w).map(([r, c]) => r + ',' + c) : []);
    $('#xw-grid').innerHTML = Array.from({ length: XW.p.h }, (_, r) => Array.from({ length: XW.p.w }, (_, c) => {
      const k = r + ',' + c; if (!XW.ans[k]) return '<div class="xw-block"></div>';
      const cls = ['xw-cell', inWord.has(k) && 'on', r === XW.r && c === XW.c && 'cur', XW.wrong.has(k) && 'wrong', XW.solved && 'done'].filter(Boolean).join(' ');
      return `<button class="${cls}" type="button" data-xc="${k}" aria-label="${esc((XW.nums[k] ? XW.nums[k] + ' ' : '') + (XW.fill[k] || T('blank')))}">${XW.nums[k] ? `<span class="xw-n">${XW.nums[k]}</span>` : ''}<span class="xw-l">${esc(XW.fill[k] || '')}</span></button>`;
    }).join('')).join('');
    const cl = $('#xw-clue'); if (cl) cl.hidden = XW.solved; if (cl && w) cl.innerHTML = `<b>${w.n} ${esc(T(w.dir === 'A' ? 'Across' : 'Down'))}</b> ${esc(w.clue)}`;
    document.querySelectorAll('[data-xclue]').forEach(b => b.classList.toggle('on', !!w && b.dataset.xclue === w.dir + w.n));
    const done = $('#xw-done'); if (done) done.innerHTML = XW.solved ? xwDoneHtml() : '';
  }
  function xwDoneHtml() {
    const facts = [...new Set(XW.p.words.map(w => w.fact))];
    return `<div class="xw-win enamel"><div class="spot-k">${esc(T(XW.helped ? 'Solved, with a little help' : 'Solved!'))}</div>
      <h3 class="glow-pink">${esc(T("Here's what you just learned"))}</h3><ul>${facts.map(f => `<li>${esc(f)}</li>`).join('')}</ul>
      <div class="btns"><button class="tube-btn wide" type="button" data-xwlist="1">${esc(T('Pick another puzzle'))}</button><button class="tube-btn off" type="button" id="xwshare">${esc(T('Share it'))}</button></div></div>`;
  }
  function xwType(ch) {
    if (!XW || XW.solved) return;
    const k = XW.r + ',' + XW.c; XW.fill[k] = ch; XW.wrong.delete(k);
    const w = xwWord(), cells = w ? xwCells(w) : [], i = cells.findIndex(([r, c]) => r === XW.r && c === XW.c);
    if (i >= 0 && i < cells.length - 1) { XW.r = cells[i + 1][0]; XW.c = cells[i + 1][1]; }
    else if (w) xwJump(1, true);
    xwCheckSolved(); xwSave(); xwDraw();
  }
  function xwBack() {
    if (!XW || XW.solved) return;
    const k = XW.r + ',' + XW.c;
    if (XW.fill[k]) { delete XW.fill[k]; XW.wrong.delete(k); }
    else { const w = xwWord(), cells = w ? xwCells(w) : [], i = cells.findIndex(([r, c]) => r === XW.r && c === XW.c);
      if (i > 0) { XW.r = cells[i - 1][0]; XW.c = cells[i - 1][1]; delete XW.fill[XW.r + ',' + XW.c]; } }
    xwSave(); xwDraw();
  }
  // next or previous clue (across first, then down), landing on its first empty square
  function xwJump(step, skipFull) {
    const list = XW.p.words, w = xwWord(); let i = list.indexOf(w);
    for (let n = 0; n < list.length; n++) {
      i = (i + step + list.length) % list.length; const x = list[i];
      const cells = xwCells(x), empty = cells.find(([r, c]) => !XW.fill[r + ',' + c]);
      if (skipFull && !empty) continue;
      XW.dir = x.dir; [XW.r, XW.c] = empty || cells[0]; return;
    }
  }
  function xwCheckSolved() {
    const keys = Object.keys(XW.ans);
    if (keys.every(k => XW.fill[k] === XW.ans[k])) { XW.solved = true; track({ k: 'xw', id: 'solved-' + XW.p.id }); setTimeout(() => { const d = $('#xw-done'); d && d.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 200); }
  }
  function xwCheck() { Object.keys(XW.ans).forEach(k => { if (XW.fill[k] && XW.fill[k] !== XW.ans[k]) XW.wrong.add(k); }); xwDraw(); }
  function xwReveal() { const w = xwWord(); if (!w) return; xwCells(w).forEach(([r, c, ch]) => { XW.fill[r + ',' + c] = ch; XW.wrong.delete(r + ',' + c); }); XW.helped = true; xwCheckSolved(); xwSave(); xwDraw(); }
  function xwReset() { XW.fill = {}; XW.wrong.clear(); XW.solved = false; XW.helped = false; const f = XW.p.words[0]; XW.r = f.r; XW.c = f.c; XW.dir = f.dir; xwSave(); render(true); }
  function xwShare() {
    const text = `${T('I solved Easton crossword')} #${XW.p.id.replace(/\D/g, '')}${XW.helped ? '' : ' ' + T('with no help')}. ${T('Can you?')}`, url = 'https://littleappleeaston.com/#games';
    if (navigator.share) navigator.share({ title: 'Little Apple Easton crossword', text, url }).catch(() => {});
    else if (navigator.clipboard) navigator.clipboard.writeText(text + ' ' + url).then(() => { const b = $('#xwshare'); if (b) b.textContent = T('Copied'); }).catch(() => {});
  }
  /* Chalkborg's Side Quest: a walk to five real spots where Chalkborgs have turned up (takeovers.json, artist spot.quest).
     "I'm here" checks the phone's location against the spot (within 150 m); if location is off, an honest "I found it"
     works instead. Progress stays on this phone. */
  const SQ_KEY = 'littleapple-sidequest', SQ_NEAR = 150;
  const sqQuest = () => { const q = TO.artist && TO.artist.spot && TO.artist.spot.quest; return q && (q.stops || []).some(x => P[x.place]) ? { ...q, stops: q.stops.filter(x => P[x.place]) } : null; };
  const sqDone = () => { try { return JSON.parse(localStorage.getItem(SQ_KEY) || '[]'); } catch (e) { return []; } };
  const sqSave = got => { try { localStorage.setItem(SQ_KEY, JSON.stringify(got)); } catch (e) {} };
  function sqCard() {
    const q = sqQuest(); if (!q) return '';
    const n = sqDone().filter(id => q.stops.some(x => x.place === id)).length;
    return `<button class="sq-card" type="button" data-sq="open"><img class="sq-card-bot" src="/img/artists/chalkborg/yellow-borg-sit.png" alt="" aria-hidden="true">
      <span class="sq-card-k">${esc(T('New · Chalkborg takeover'))}</span><span class="sq-card-t">${esc(T(q.title))}</span>
      <span class="sq-card-p">${esc(T('A walk around downtown. Five stops. One runaway robot.'))}</span>
      <span class="sq-card-go">${esc(n >= q.stops.length ? T('Done! See your quest') : n ? `${n}/${q.stops.length} · ${T('Keep going')}` : T('Start the quest'))} →</span></button>`;
  }
  function sideQuestScreen() {
    const q = sqQuest(); if (!q) { S.sq = false; return gamesScreen(); }
    const got = sqDone(), n = q.stops.filter(x => got.includes(x.place)).length, all = n >= q.stops.length;
    const next = q.stops.findIndex(x => !got.includes(x.place));
    const stop = (x, i) => { const p = P[x.place], ok = got.includes(x.place), open = i === next;
      return `<li class="sq-stop${ok ? ' ok' : ''}${open ? ' open' : ''}${!ok && !open ? ' locked' : ''}">
        <span class="sq-n">${ok ? '<img src="/img/artists/chalkborg/doodles/star.png" alt="">' : i + 1}</span>
        <div class="sq-body"><div class="sq-name">${ok || open ? esc(p.name) : esc(T('Stop')) + ' ' + (i + 1)}</div>
          ${ok ? `<p class="sq-found">${esc(T(x.found))}</p><button class="sq-pol" type="button" data-polaroid-place="${esc(p.id)}">${esc(T('Make a Polaroid here'))} →</button>`
            : open ? `<p class="sq-clue">${esc(T(x.clue))}</p>
              <div class="sq-btns"><button class="tube-btn" type="button" data-sqcheck="${esc(p.id)}">${esc(T('I\'m here'))}</button>${p.lat != null ? `<button class="tube-btn off" type="button" data-showmap="${esc(p.id)}">${esc(T('On the map'))}</button>` : ''}</div>
              <p class="sq-msg" id="sq-msg" aria-live="polite"></p>`
            : `<p class="sq-lock">${esc(T('Finish the stop before this one to see the clue.'))}</p>`}</div></li>`; };
    return `<button class="xw-back" type="button" data-sq="back">← ${esc(T('All games'))}</button>
      <section class="sq">
        <img class="sq-hero" src="/img/artists/chalkborg/jack-bot-white.png" alt="" aria-hidden="true">
        <h2 class="title glow-pink">${wear(T(q.title))}</h2>
        <p class="subtitle">${esc(T(q.intro))}</p>
        <div class="sq-prog" aria-label="${n} ${esc(T('of'))} ${q.stops.length}">${q.stops.map(x => `<span class="${got.includes(x.place) ? 'on' : ''}"></span>`).join('')}<b>${n}/${q.stops.length}</b></div>
        ${all ? `<div class="sq-win enamel"><img src="/img/artists/chalkborg/yellow-borg-sit.png" alt=""><h3>${esc(T(q.done))}</h3>
          <p>${esc(T('Post your Polaroids and tag @chalkborg and @littleappleeaston.'))}</p>
          <div class="btns"><a class="tube-btn" href="/chalkborg/">${esc(T('Meet Chalkborg'))}</a><button class="tube-btn off" type="button" data-sq="reset">${esc(T('Play again'))}</button></div></div>` : ''}
        <ol class="sq-list">${q.stops.map(stop).join('')}</ol>
        ${q.note ? `<p class="empty" style="margin-top:14px">${esc(T(q.note))}</p>` : ''}
      </section>`;
  }
  function sqCheck(id, honor) {
    const p = P[id], msg = $('#sq-msg'); if (!p) return;
    const pass = () => { const got = sqDone(); if (!got.includes(id)) { got.push(id); sqSave(got); track({ k: 'card', id: 'sidequest-' + id }); } render(true); };
    if (honor || p.lat == null) return pass();
    if (!navigator.geolocation) { if (msg) msg.innerHTML = `${esc(T('This phone can\'t share its location.'))} <button class="sq-honor" type="button" data-sqhonor="${esc(id)}">${esc(T('I found it'))}</button>`; return; }
    if (msg) msg.textContent = T('Looking for you…');
    navigator.geolocation.getCurrentPosition(pos => {
      const m = metres({ lat: pos.coords.latitude, lng: pos.coords.longitude }, { lat: p.lat, lng: p.lng });
      if (m <= SQ_NEAR + Math.min(pos.coords.accuracy || 0, 100)) return pass();
      if (msg) msg.textContent = m < 1609 ? `${T('Not quite. You\'re about')} ${Math.round(m / 10) * 10} m ${T('away. Keep walking.')}` : `${T('Not quite. You\'re about')} ${(m / 1609).toFixed(1)} ${T('miles away.')}`;
    }, () => { if (msg) msg.innerHTML = `${esc(T('Location is off, so we can\'t check. On the honor system, then:'))} <button class="sq-honor" type="button" data-sqhonor="${esc(id)}">${esc(T('I found it'))}</button>`; }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 });
  }
  function gamesScreen() {
    if (S.sq && sqQuest()) return sideQuestScreen();
    if (!XWS) return `<h2 class="title glow-pink">${wear('Games')}</h2><p class="subtitle">${esc(T('Loading…'))}</p>`;
    if (XW && S.xw === XW.p.id) {
      const A = XW.p.words.filter(w => w.dir === 'A'), D = XW.p.words.filter(w => w.dir === 'D');
      const list = (h, ws) => `<div class="xw-list"><div class="sec">${esc(T(h))}</div>${ws.map(w => `<button class="xw-li" type="button" data-xclue="${w.dir}${w.n}"><b>${w.n}</b><span>${esc(w.clue)}</span></button>`).join('')}</div>`;
      return `<button class="xw-back" type="button" data-xwlist="1">← ${esc(T('All puzzles'))}</button>
        <h2 class="title glow-pink" style="margin-top:6px">${wear(T('Easton Crossword') + ' #' + (XWS.indexOf(XW.p) + 1))}</h2>
        <div class="xw-clue" id="xw-clue" aria-live="polite"></div>
        <div class="xw-wrap"><div class="xw-grid" id="xw-grid" style="grid-template-columns:repeat(${XW.p.w},1fr);max-width:${XW.p.w * 46}px"></div>
        <input id="xw-in" class="xw-in" type="text" value=" " autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false" enterkeyhint="next" aria-label="${esc(T('Type a letter'))}"></div>
        <div class="xw-tools"><button class="chip" type="button" id="xwprev" aria-label="${esc(T('Previous clue'))}">←</button><button class="chip" type="button" id="xwcheck">${esc(T('Check'))}</button><button class="chip" type="button" id="xwreveal">${esc(T('Reveal word'))}</button><button class="chip" type="button" id="xwreset">${esc(T('Start over'))}</button><button class="chip" type="button" id="xwnext" aria-label="${esc(T('Next clue'))}">→</button></div>
        <div id="xw-done"></div>
        <div class="xw-lists">${list('Across', A)}${list('Down', D)}</div>`;
    }
    return `<h2 class="title glow-pink">${wear('Games')}</h2><p class="subtitle">${esc(T('Play your way through Easton history, one fun fact at a time'))}</p>
      ${sqCard()}
      <div class="sec">${esc(T('Easton Crossword'))}</div>
      <div class="xw-cards">${XWS.map((p, i) => { const s = xwLoad(p.id), started = s.fill && Object.keys(s.fill).length;
        return `<button class="xw-card enamel${s.solved ? ' solved' : ''}" type="button" data-xwopen="${esc(p.id)}"><span class="xw-card-n">#${i + 1}</span><span class="xw-card-t">${esc(s.solved ? T('Solved') : started ? T('Keep going') : T('Play'))}</span><span class="xw-card-s">${p.words.length} ${esc(T('clues'))}</span></button>`; }).join('')}</div>
      <p class="empty" style="margin-top:18px">${esc(T('Every answer is a real piece of Easton history. Solve one to read the stories behind it.'))}</p>`;
  }

  /* ---------- Easton alerts ----------
     A card on Today to turn on notifications (sent by the owner from /admin/, through netlify/functions/push.mjs).
     iPhone and iPad only allow them once the app is on the home screen, so there the card says how. Hidden for good
     after "No thanks", or if the phone has blocked notifications for the site. */
  const pushOK = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const alertsState = () => { try { return localStorage.getItem('la-alerts') || ''; } catch (e) { return 'no'; } };
  const bell = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M12 3a6 6 0 0 0-6 6v3.6L4.3 16a.8.8 0 0 0 .7 1.2h14a.8.8 0 0 0 .7-1.2L18 12.6V9a6 6 0 0 0-6-6Z" fill="currentColor"/><path d="M9.5 19a2.5 2.5 0 0 0 5 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  function alertsBlock() {
    const st = alertsState();
    if (st === 'no') return '';
    if (st === 'on') return `<div class="alerts-on" id="alerts">${bell}<span>${esc(T('Easton alerts are on.'))}</span><button type="button" data-alerts="off">${esc(T('Turn off'))}</button></div>`;
    const ios = isIOS(), canNow = pushOK() && !(ios && !standalone());
    if (!canNow && !ios) return '';
    if (pushOK() && Notification.permission === 'denied') return '';
    return `<div class="alerts-card" id="alerts"><button class="alerts-x" type="button" data-alerts="no" aria-label="${esc(T('No thanks'))}">×</button>
      <div class="alerts-head">${bell}<b>${esc(T('Get Easton alerts'))}</b></div>
      <p>${esc(T('A heads-up on your phone when something good is happening in town. Once or twice a week, tops.'))}</p>
      ${canNow ? `<button class="alerts-btn" type="button" data-alerts="on">${esc(T('Turn on alerts'))}</button>`
        : `<p class="alerts-ios">${esc(T('On iPhone and iPad, put the app on your home screen first: tap Share, then Add to Home Screen. Then open it from there and turn alerts on here.'))}</p>`}
      <p class="alerts-msg" hidden></p></div>`;
  }
  const b64u = s => { const p = '='.repeat((4 - s.length % 4) % 4), b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); };
  const lang = () => (window.I18N && I18N.lang === 'es' ? 'es' : 'en');
  async function alertsOn() {
    const reg = await navigator.serviceWorker.ready;
    if ((await Notification.requestPermission()) !== 'granted') throw new Error('denied');
    const { key } = await fetch('/api/push/key').then(r => r.json());
    const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(key) });
    const r = await fetch('/api/push/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sub: sub.toJSON(), lang: lang() }) });
    if (!r.ok) throw new Error('server');
  }
  async function alertsOff() {
    const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription();
    if (sub) { fetch('/api/push/unsubscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => {}); await sub.unsubscribe().catch(() => {}); }
  }
  const setAlerts = v => { try { v ? localStorage.setItem('la-alerts', v) : localStorage.removeItem('la-alerts'); } catch (e) {} };
  const reAlerts = () => { const el = $('#alerts'), html = alertsBlock(); if (!el) return; if (!html) el.remove(); else el.outerHTML = html; };
  document.addEventListener('click', async ev => {
    const b = ev.target.closest('[data-alerts]'); if (!b) return;
    const what = b.dataset.alerts;
    if (what === 'no') { setAlerts('no'); track({ k: 'alerts', id: 'no' }); return reAlerts(); }
    if (what === 'off') { b.disabled = true; await alertsOff(); setAlerts(''); track({ k: 'alerts', id: 'off' }); return reAlerts(); }
    if (what === 'on') {
      const msg = document.querySelector('#alerts .alerts-msg'); b.disabled = true; b.textContent = T('One sec…');
      try { await alertsOn(); setAlerts('on'); track({ k: 'alerts', id: 'on' }); reAlerts(); }
      catch (e) {
        b.disabled = false; b.textContent = T('Turn on alerts');
        if (msg) { msg.hidden = false; msg.textContent = e.message === 'denied' ? T('Your phone said no. You can allow notifications for this site in your phone’s settings, then try again.') : T('That didn’t work. Try again in a minute.'); }
      }
    }
  });
  // keep a phone that's signed up current (its language, or a new address after the browser renewed it); if the
  // person turned notifications off in their phone's settings, the card comes back as a plain offer
  if (alertsState() === 'on' && pushOK()) window.addEventListener('load', () => navigator.serviceWorker.ready.then(async reg => {
    const sub = await reg.pushManager.getSubscription();
    if (!sub || Notification.permission !== 'granted') { setAlerts(''); return reAlerts(); }
    fetch('/api/push/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sub: sub.toJSON(), lang: lang() }) }).catch(() => {});
  }).catch(() => {}));

  function bitesBlock() {
    const real = bites.filter(b => !b.example);
    // while there are only one or two real ones, a couple of faded examples sit below them, in a section of their own
    const ghosts = real.length < 3 ? bites.filter(b => b.example).slice(0, 2) : [];
    const ghostBlock = ghosts.length ? `<div class="bites-h ghost-h">${esc(T('Examples: how yours could look'))}</div><div class="bites ghosts">${ghosts.map(b => biteTicket(b)).join('')}</div>` : '';
    const head = `<div class="sec">${esc(T('Small Bites'))}</div><p class="bites-sub">${esc(T('Happy hours and daily specials around town.'))}</p>`;
    if (isHoliday()) return head + `<p class="bites-none bites-break">${esc(T('Small Bites are taking a break for Christmas. Happy hours and specials are back after the holiday.'))}</p>`;
    if (!real.length) return head + `<a class="bite-ticket empty" href="/bites/"><span class="bt-offer">${esc(T('Coming soon'))}</span><span class="bt-when">${esc(T('Happy hours and daily specials from downtown.'))}</span>
      <span class="bt-use">${esc(T('Own a business? Add your happy hour'))} →</span></a>` + ghostBlock;
    const now = [], later = [], next = [];
    real.forEach(b => { const t = biteToday(b); if (t && t.now) now.push([b, hm(b.to) ?? 1440]); else if (t) later.push([b, t.from]); else { const n = biteNext(b); if (n) next.push([b, n.i * 1440 + n.from]); } });
    [now, later, next].forEach(g => g.sort((x, y) => x[1] - y[1] || biteName(x[0]).localeCompare(biteName(y[0]))));
    const all = S.bitesAll, hidden = (all ? 0 : Math.max(0, now.length - BITE_SHOW.now) + Math.max(0, later.length - BITE_SHOW.later) + Math.max(0, next.length - BITE_SHOW.next));
    const group = (label, list, cap, cls) => list.length ? `<div class="bites-h${cls ? ' ' + cls : ''}">${esc(T(label))}<span>${list.length}</span></div><div class="bites">${(all ? list : list.slice(0, cap)).map(x => biteTicket(x[0])).join('')}</div>` : '';
    return head + (now.length ? '' : `<p class="bites-none">${esc(T(later.length ? 'Nothing on right now. Here’s what’s later.' : 'No more specials today. Here’s what’s coming up.'))}</p>`)
      + group('On now', now, BITE_SHOW.now, 'on') + group('Later today', later, BITE_SHOW.later) + group('Coming up', next, BITE_SHOW.next)
      + (hidden || all ? `<button class="bites-all" type="button" data-bites-all="1">${esc(all ? T('Show fewer') : T('See all {n} specials').replace('{n}', now.length + later.length + next.length))} ${all ? '↑' : '→'}</button>` : '')
      + ghostBlock
      + `<p class="bites-more"><a href="/bites/">${esc(T('Own a business? Add your happy hour'))} →</a></p>`;
  }
  // the coupon: full screen, with a ticking watch and the time to the second, so staff can tell it's live, not a screenshot
  let biteTimer = null;
  const usedKey = 'littleapple-bites';
  const usedMap = () => { try { return JSON.parse(localStorage.getItem(usedKey) || '{}'); } catch (e) { return {}; } };
  function biteCoupon(id) {
    const b = bites.find(x => x.id === id); if (!b) return;
    const t = biteToday(b), deal = isDeal(b), used = b.example || !deal ? null : usedMap()[b.id], limit = b.limit || 'day', name = biteName(b);
    const usedAgo = used ? Date.now() - used.at : Infinity;
    // re-opening within 30 minutes still shows it (people get asked twice); after that the limit applies
    const spent = used && usedAgo > 30 * 60e3 && (limit === 'once' || (limit === 'day' && used.day === NOW.ymd));
    const live = t && t.now && !spent;
    if (live && deal && !b.example && !(used && usedAgo <= 30 * 60e3)) {
      const m = usedMap(); m[b.id] = { day: NOW.ymd, at: Date.now() };
      try { localStorage.setItem(usedKey, JSON.stringify(m)); } catch (e) {}
      track({ k: 'bite', id: b.id });
    }
    if (!deal && !b.example) track({ k: 'bite', id: b.id });
    const note = spent ? T(limit === 'once' ? 'You used this one already. Thanks for coming by!' : 'Used today. Come back tomorrow for another.')
      : !t ? biteWhen(b) : !t.now ? T('Good from') + ' ' + fmt(t.from) + ' ' + T('today') : '';
    closeSheet();
    const root = document.createElement('div'); root.id = 'biteroot'; root.className = 'bite-coupon' + (live && deal ? ' live' : ' idle');
    root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', T(biteKind(b)) + ': ' + name);
    root.innerHTML = `<button class="sheet-close" type="button" id="biteclose" aria-label="Close">×</button>
      <div class="bc-card">
        <img class="bc-logo" src="/img/logo-bite.png" alt="Little Apple Easton" width="1200" height="422">
        ${b.example ? `<div class="bc-example">${esc(T('Example: this is how a happy hour or special looks in the app.'))} <a href="/bites/">${esc(T('Add yours'))} →</a></div>` : ''}
        <div class="bc-kicker">${esc(T(biteKind(b)))}</div>
        <div class="bc-name">${esc(name)}</div>
        <div class="bc-offer${b.offer.length > 36 ? ' long' : ''}">${esc(b.offer)}</div>
        ${b.details ? `<p class="bc-details">${esc(b.details)}</p>` : ''}
        ${!deal ? `<p class="bc-note">${esc(t && t.now ? T('On now. No app needed, just ask for it.') : note || T('No app needed, just ask for it.'))}</p>`
          : live ? `<div class="bc-live"><span class="bc-watch" aria-hidden="true"><img src="/img/hero-watch.png" alt=""><svg viewBox="-100 -100 200 200"><g class="bh"><path d="M0 12 L-5 0 L0 -50 L5 0 Z"/></g><g class="bm"><path d="M0 14 L-3.4 0 L0 -78 L3.4 0 Z"/></g><g class="bs"><path d="M0 18 L-1.4 0 L0 -84 L1.4 0 Z"/></g><circle r="7"/></svg></span>
          <div><div class="bc-time" id="bctime"></div><div class="bc-show">${esc(T('Show this screen at the counter'))}</div></div></div>`
          : `<p class="bc-note">${esc(note)}</p>`}
        ${b.fine ? `<p class="bc-fine">${esc(b.fine)}</p>` : ''}
        <div class="bc-foot">${esc(biteDays(b))}${biteHours(b) ? ' · ' + esc(biteHours(b)) : ''}${b.end ? ' · ' + T('through') + ' ' + esc(dayLabel(b.end).replace(/ · .*/, '')) : ''}</div>
        ${bitePlanBlock(b)}
      </div>`;
    document.querySelector('.app').appendChild(root);
    $('#biteclose').focus({ preventScroll: true });
    const tick = () => {
      const el = $('#bctime'); if (!el) return;
      const d = new Date(), [hr, min, sec] = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23' }).formatToParts(d).filter(x => x.type !== 'literal').map(x => +x.value % (x.type === 'hour' ? 12 : 60));
      el.textContent = d.toLocaleString(window.I18N && I18N.lang === 'es' ? 'es-US' : 'en-US', { timeZone: 'America/New_York', weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit' });
      const set = (c, deg) => { const g = root.querySelector(c); if (g) g.setAttribute('transform', `rotate(${deg})`); };
      set('.bh', (hr + min / 60) * 30); set('.bm', (min + sec / 60) * 6); set('.bs', sec * 6);
    };
    clearInterval(biteTimer); tick(); biteTimer = setInterval(tick, 250);
  }
  function closeBite() { clearInterval(biteTimer); const r = $('#biteroot'); if (r) r.remove(); }

  // a takeover's logo when we have one (it carries the name), otherwise the name in neon
  // a place with no logo can have a "cardPhoto" instead; the photo doesn't carry the name, so the name goes under it
  const toName = p => p.logo ? `<img class="to-logo" src="${esc(p.logo)}" alt="${esc(p.name)}" loading="lazy">`
    : p.cardPhoto ? `<img class="to-logo to-photo" src="${esc(p.cardPhoto)}" alt="" loading="lazy">` : `<span class="name glow-lime">${wear(p.name)}</span>`;
  const toKind = (p, b) => !p.logo && p.cardPhoto ? p.name : (b.headline || p.sub);
  // one takeover spot as a photo card: their photo big on top (takeovers.json "photo", else the listing's photo),
  // their logo as a round badge on it, then the name, what they are, the offer and the OPEN sign.
  // With no photo yet, the logo fills the picture instead.
  const toPhoto = (p, b) => b.photo || p.photo || (p.photos || [])[0] || p.cardPhoto || '';
  function toTile(b) {
    const p = P[b.place], o = openState(p), ph = toPhoto(p, b);
    const pic = ph ? `<img class="to-ph" src="${esc(ph)}" alt="" loading="lazy">${p.logo ? `<img class="to-badge" src="${esc(p.logo)}" alt="" loading="lazy">` : ''}`
      : p.logo ? `<span class="to-pic-logo"><img src="${esc(p.logo)}" alt="" loading="lazy"></span>` : `<span class="to-pic-logo"><span class="name glow-lime">${wear(p.name)}</span></span>`;
    return `<button class="takeover enamel small has-pic" type="button" data-place="${esc(p.id)}" data-to="${esc(p.id)}">
      <span class="to-pic${ph ? '' : ' no-ph'}">${pic}</span>
      ${ph || p.logo ? `<span class="to-nm">${esc(p.name)}</span>` : ''}
      <span class="kind">${esc(b.headline || p.sub || '')}</span>${b.offer ? `<span class="offer">${esc(b.offer)}</span>` : ''}
      <span class="foot">${spotSign(p, o)}${p.example ? '<span class="example">Example</span>' : ''}</span></button>`;
  }
  function businessBlock() {
    const list = TO.businesses, ex = TO.data && TO.data.exampleTakeover;
    if (!list.length) return ex && ex.name ? `<div class="sec sec-tagged"><span class="to-head glow-pink">${esc(T("This week's takeover"))}</span><a class="sec-pill" href="/takeovers/">${esc(T('4 spots available a week. Get listed today.'))}</a></div>
      <a class="takeover enamel" href="/takeovers/">${rivets}<span class="name glow-lime">${wear(ex.name)}</span>
        <span class="kind">${esc(ex.headline || '')}</span>${ex.offer ? `<span class="offer">${esc(ex.offer)}</span>` : ''}
        <span class="foot"><span class="example">Example</span></span></a>` : '';
    const full = list.length >= ((TO.data && TO.data.businessesPerWeek) || 4);
    if (list.length > 1) return `<div class="sec sec-tagged"><span class="to-head glow-pink">${esc(T("This week's takeovers"))}</span><a class="sec-pill" href="/takeovers/">${esc(T(full ? 'All 4 spots taken this week. Book yours for an upcoming week.' : '4 spots available a week. Get listed today.'))}</a></div><div class="to-grid">${list.map(b => toTile(b)).join('')}</div>`;
    const b = list[0], p = P[b.place], o = openState(p);
    return `<div class="sec sec-tagged"><span class="to-head glow-pink">${esc(T("This week's takeover"))}</span><a class="sec-pill" href="/takeovers/">${esc(T('4 spots available a week. Get listed today.'))}</a></div>
      <button class="takeover enamel" type="button" data-place="${esc(p.id)}" data-to="${esc(p.id)}">${rivets}
        ${toName(p)}
        <span class="kind">${esc(toKind(p, b))}</span>
        ${b.offer ? `<span class="offer">${esc(b.offer)}</span>` : ''}
        <span class="foot">${spotSign(p, o)}${p.example ? '<span class="example">Example</span>' : ''}</span>
      </button>`;
  }
  // the presenting sponsor, under the sign on Today. Until someone takes it, the open spot links to sponsoring.
  const spId = sp => sp.place || String(sp.name).toLowerCase().replace(/[^a-z0-9]+/g, '-');
  // one sponsor's name, linked to their listing or site
  function spName(sp, cls) {
    const a = `class="${cls}" data-sp="${esc(spId(sp))}"`;
    if (sp.place && P[sp.place]) return `<button ${a} type="button" data-place="${esc(sp.place)}">${esc(sp.name)}</button>`;
    if (sp.artist && artists.some(x => x.id === sp.artist)) return `<button ${a} type="button" data-artist="${esc(sp.artist)}">${esc(sp.name)}</button>`;
    return sp.url ? `<a ${a} href="${esc(sp.url)}" target="_blank" rel="noopener">${esc(sp.name)}</a>` : `<span ${a}>${esc(sp.name)}</span>`;
  }
  // the top of Today shows only the Whole Apple; Slices and Seeds are thanked in the card at the bottom
  function sponsorLine() {
    const sp = TO.sponsor;
    if (!sp) return '<a class="presented open" href="/takeovers/#sponsor" data-sp="open-spot"><span class="by">Presented by</span><span class="who">' + esc(T('your company name?')) + '</span></a>';
    return `<div class="presented"><span class="by">Presented by</span>${spName(sp, 'who')}</div>`;
  }

  // the thank-you list at the foot of Today: every sponsor, Seeds included. Until there are any, an invitation.
  // "Special thanks to our sponsors" at the foot of Today: the Whole Apple biggest, slices next, seeds smallest.
  // Until someone sponsors, a sample card (takeovers.json exampleSponsors) shows how it will look, tagged Example.
  function keptFree() {
    // a house line ("house": true, like Aerin's own name under the sign) isn't a paid sponsor, so it isn't thanked here
    const all = TO.supporters.filter(x => !x.house), ex = TO.data && TO.data.exampleSponsors;
    let tiers, example = false;
    if (all.length) tiers = ['apple', 'slice', 'seed'].map(k => [k, all.filter(x => x.tier === k).map(x => spName(x, 'ty-name'))]);
    else if (ex) { example = true; tiers = ['apple', 'slice', 'seed'].map(k => [k, (ex[k] || []).map(n => `<span class="ty-name">${esc(n)}</span>`)]); }
    else return `<p class="kept"><a href="/takeovers/#sponsor">${esc(T('Little Apple is free for Easton and visitors. Own a slice of the apple and help keep it that way'))} →</a></p>`;
    const label = { apple: 'The Whole Apple', slice: 'Slices', seed: 'Seeds' };
    const you = `<a class="ty-name ty-you" href="/takeovers/#sponsor">${esc(T('YOU!'))}</a>`;
    const yours = `<a class="ty-name ty-open" href="/takeovers/#sponsor">${esc(T('your company name'))}</a>`;
    return `<section class="thanks enamel">${example ? '<span class="example">Example</span>' : ''}
      <h2 class="ty-head">${esc(T('Special thanks to our sponsors'))}</h2>
      ${tiers.map(([k, names]) => (names.length || k === 'seed' || (k === 'apple' && !example)) ? `<div class="ty-tier ty-${k}"><span class="ty-label">${esc(T(label[k]))}</span>
        <div class="ty-names">${k === 'seed' ? [...names, you].join('<i>, </i>') : names.length ? names.join('<br>') : yours}</div></div>` : '').join('')}
      <a class="ty-join" href="/takeovers/#sponsor">${esc(T('Own a slice'))} →</a></section>`;
  }
  // the featured business, next to the featured artist on Today
  // The featured business: a wide paper card across Today, with up to three of their recent posts in a carousel.
  // Posts are kept in the app (takeovers.json featuredBusinesses[].posts: img, url, caption), never embedded from
  // Instagram, so no social media code runs in the app. Each post links to the real one.
  function featuredBusinessBlock() {
    const f = TO.featured; if (!f) return '';
    const p = P[f.place], o = openState(p), posts = [];
    // always three photos: the posts we were given first, then the listing's own photos
    [...(f.posts || []), ...[p.photo, ...(p.photos || [])].map(img => ({ img }))].forEach(x => { if (x && x.img && !posts.some(y => y.img === x.img) && posts.length < 3) posts.push(x); });
    const handle = f.instagram ? String(f.instagram).replace(/^@/, '') : '';
    const head = `<div class="bf-head">
        <div class="frame">${p.logo ? `<img class="art" src="${esc(p.logo)}" alt="${esc(p.name)} logo">` : `<div class="art biz-initials">${esc(initials(p.name))}</div>`}</div>
        <div style="min-width:0"><span class="botw-tag">${esc(T(f.tag || 'Business of the week'))}</span><div class="who glow-pink">${wear(p.name)}</div>
          <div class="med">${esc(p.sub)}${p.addr ? ' · ' + esc(shortAddr(p.addr)) : ''}</div>
          ${f.note ? `<p>${esc(f.note)}</p>` : ''}
          <div class="bf-actions">${spotSign(p, o)}
            <button class="bf-link" type="button" data-place="${esc(p.id)}">See the listing →</button></div></div>
      </div>`;
    const strip = posts.length ? `<div class="bf-posts" role="region" aria-label="${esc(T('Latest from') + ' ' + (handle ? '@' + handle : p.name))}" tabindex="0">
        ${posts.map((x, i) => `<a class="bf-post" href="${esc(x.url || (handle ? 'https://www.instagram.com/' + handle + '/' : p.url || '#'))}" target="_blank" rel="noopener" data-pk="web" data-pl="${esc(p.id)}">
          <img src="${esc(x.img)}" alt="${esc(x.alt || x.caption || p.name + ' post ' + (i + 1))}" loading="lazy">
          ${x.caption ? `<span class="bf-cap">${esc(x.caption)}</span>` : ''}</a>`).join('')}
      </div>
      ${posts.length > 1 ? `<div class="bf-dots" aria-hidden="true">${posts.map((x, i) => `<button type="button" tabindex="-1" data-bfdot="${i}"${i ? '' : ' class="on"'}></button>`).join('')}</div>` : ''}` : '';
    const follow = handle ? `<a class="bf-follow" href="https://www.instagram.com/${esc(handle)}/" target="_blank" rel="noopener" data-pk="web" data-pl="${esc(p.id)}">${esc(T('Follow'))} @${esc(handle)} ${esc(T('on Instagram'))}</a>` : '';
    return `<div class="sec">${esc(f.title || 'Featured business')}</div><a class="botw-nom" href="/nominate/">${esc(T('Nominate next month’s business of the week here'))} →</a>
      <section class="bizfeature-wide enamel${posts.length ? ' has-posts' : ''}">${head}${strip}${follow}</section>`;
  }
  // the carousel's dots follow the swipe, and tapping a dot slides to that post
  document.addEventListener('scroll', e => {
    const st = e.target; if (!st.classList || !st.classList.contains('bf-posts')) return;
    const posts = st.querySelectorAll('.bf-post'); if (!posts.length) return;
    const w = posts[0].getBoundingClientRect().width + 14, i = Math.round(st.scrollLeft / w);
    st.parentElement.querySelectorAll('[data-bfdot]').forEach((d, k) => d.classList.toggle('on', k === i));
  }, true);
  // open call: an artist's work on the home screen, in the card the Name This App winner had
  // a big button to the Easton Public Market tab (Town > Market)
  function marketButton() {
    return `<button class="mkt-btn" type="button" data-seg="market"><img class="mb-logo" src="/img/biz/easton-public-market.png" alt=""><span class="mb-txt"><span class="mb-k">${esc(T('Easton Public Market'))}</span><span class="mb-t">${esc(T('Hours and every vendor inside'))} →</span></span></button>`;
  }
  function winnerBlock() {
    return `<div class="sec winner-sec">${esc(T('Your art here'))}</div>
      <a class="artist enamel feature winner art-call" href="/join/#artist">
        <div class="frame"><img class="art" src="/img/your-art-here.jpg" alt="${esc(T('A colorful painting of hands pouring a martini, hanging in a downtown cafe'))}" style="object-fit:cover;aspect-ratio:3/4"></div>
        <div style="min-width:0"><div class="who glow-pink">${esc(T('Your art here'))}</div>
          <div class="med">${esc(T('Easton artists · free'))}</div>
          <p>${esc(T('Make art in Easton? Each month an artist gets this spot on the home screen, with where to see or buy the work. Send yours in today. It’s free.'))}</p>
          <span class="winner-go">${esc(T('Submit your art →'))}</span></div>
      </a>`;
  }
  // next month's artist, teased on Today from the entry's teaseFrom date until their month starts
  function teaseBlock() {
    const month = NOW.ymd.slice(0, 7);
    const t = ((TO.data && TO.data.artists) || []).find(x => x.teaseFrom && NOW.ymd >= x.teaseFrom && (x.month > month || (x.month === month && x.startAt && !past(x.startAt))));
    const a = t && artists.find(x => x.id === t.artist); if (!a) return '';
    // no links here: his profile and website live under Creatives
    return `<section class="tease enamel" aria-label="${esc(T('Coming soon'))}: ${esc(a.name)}">
      <img class="tease-bot" src="/img/artists/chalkborg/jack-bot-white.png" alt="" aria-hidden="true" width="456" height="900">
      <div class="tease-k">${esc(T('Coming soon'))}</div>
      <div class="tease-name">${esc(a.name)}</div>
      <p class="tease-t">${esc(T('Tom Smaldone’s Chalkborgs are taking over Little Apple.'))}</p>
      <a class="tube-btn tease-join" href="/join/#artist">${esc(T('Get your art listed!'))}</a>
    </section>`;
  }
  // an artist month with a "spot" (takeovers.json): a wide card on Today like the business of the week, with their photos
  function artistTakeoverBlock() {
    const t = TO.artist, sp = t && t.spot, a = sp && artists.find(x => x.id === t.artist); if (!a) return '';
    const posts = (sp.posts || []).filter(x => x && x.img).slice(0, 5), handle = String(sp.instagram || '').replace(/^@/, '');
    const head = `<div class="bf-head">
        <div class="frame"><img class="art" src="${esc(a.photo)}" alt="${esc(a.name)}"></div>
        <div style="min-width:0"><span class="botw-tag">${esc(T(sp.tag || 'Artist takeover'))}</span><div class="who glow-pink">${wear(a.name)}</div>
          <div class="med">${esc(a.medium || '')}</div>
          ${sp.note ? `<p>${esc(sp.note)}</p>` : ''}
          <div class="bf-actions">${sp.quest ? `<button class="bf-link" type="button" data-sq="open">${esc(T('Play the Side Quest'))} →</button>` : ''}<a class="bf-link" href="/${esc(a.id)}/">${esc(T('See his page'))} →</a>${a.site ? `<a class="bf-link" href="${esc(a.site)}" target="_blank" rel="noopener" data-pk="web">${esc(T('Shop'))} ${esc(a.site.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''))} →</a>` : ''}</div></div>
      </div>
      ${sp.hunt ? `<p class="at-hunt"><img src="/img/artists/chalkborg/yellow-borg-sit.png" alt="" aria-hidden="true">${esc(T(sp.hunt))} <b id="egg-count">${eggsFound().length}/${EGGS.length}</b></p>` : ''}
      `;
    const strip = posts.length ? `<div class="bf-posts" role="region" aria-label="${esc(a.name)}" tabindex="0">
        ${posts.map(x => `<a class="bf-post" href="${esc(handle ? 'https://www.instagram.com/' + handle + '/' : a.site || '#')}" target="_blank" rel="noopener" data-pk="web"><img src="${esc(x.img)}" alt="${esc(x.alt || x.caption || a.name)}" loading="lazy">${x.caption ? `<span class="bf-cap">${esc(x.caption)}</span>` : ''}</a>`).join('')}
      </div>
      ${posts.length > 1 ? `<div class="bf-dots" aria-hidden="true">${posts.map((x, i) => `<button type="button" tabindex="-1" data-bfdot="${i}"${i ? '' : ' class="on"'}></button>`).join('')}</div>` : ''}` : '';
    const follow = handle ? `<a class="bf-follow" href="https://www.instagram.com/${esc(handle)}/" target="_blank" rel="noopener" data-pk="web">${esc(T('Follow'))} @${esc(handle)} ${esc(T('on Instagram'))}</a>` : '';
    return `<div class="sec">${esc(T(t.title || 'Artist takeover'))}</div>
      <section class="bizfeature-wide artist-takeover enamel${posts.length ? ' has-posts' : ''}"><img class="at-bot" src="/img/artists/chalkborg/jack-bot-white.png" alt="" aria-hidden="true">${head}${strip}${follow}</section>`;
  }
  /* Chalkborg Easter eggs: five little Chalkborgs hidden around the app while his takeover is up. A tap counts it
     (remembered on this phone only) and says how many are left. */
  const EGGS = [
    { id: 'today', tab: 'today', at: '.radio-row', img: 'yellow-borg-sit.png', cls: 'egg-sit' },
    { id: 'events', tab: 'events', at: '#screen h2.title', img: 'jack-bot-white.png', cls: 'egg-spring' },
    { id: 'town', tab: 'directory', at: '#screen .seg, #screen h2.title', img: 'lantern-bot-white.png', cls: 'egg-peek' },
    { id: 'daynight', tab: 'guides', at: '#screen h2.title', img: 'yellow-borg-sit.png', cls: 'egg-sit egg-flip' },
    { id: 'place', sheet: ['quadrant-book-mart-and-coffee-house', 'terra-cafe', 'connexions-gallery'], img: 'lantern-bot.png', cls: 'egg-peek egg-flip egg-sheet-bot' }
  ];
  const eggsFound = () => { try { return JSON.parse(localStorage.getItem('littleapple-eggs') || '[]'); } catch (e) { return []; } };
  const eggsOn = () => !!(TO.artist && TO.artist.spot && TO.artist.artist === 'chalkborg');
  const eggBtn = e => `<button class="chalk-egg ${e.cls}${eggsFound().includes(e.id) ? ' found' : ''}" type="button" data-egg="${e.id}" aria-label="${esc(T('A hidden Chalkborg'))}"><img src="/img/artists/chalkborg/${e.img}" alt=""></button>`;
  function placeEggs() {
    if (!eggsOn()) return;
    EGGS.filter(e => e.tab === S.tab).forEach(e => { const el = $(e.at); if (el && !el.querySelector('.chalk-egg')) { el.classList.add('has-egg'); el.insertAdjacentHTML('beforeend', eggBtn(e)); } });
  }
  function sheetEgg(id) {
    if (!eggsOn()) return; const e = EGGS.find(x => x.sheet && x.sheet.includes(id)), sb = e && $('#sheetroot .signboard');
    if (sb) { sb.classList.add('has-egg'); sb.insertAdjacentHTML('beforeend', eggBtn(e)); }
  }
  function foundEgg(id) {
    const got = eggsFound(); if (!got.includes(id)) { got.push(id); try { localStorage.setItem('littleapple-eggs', JSON.stringify(got)); } catch (e) {} track({ k: 'card', id: 'egg-' + id }); }
    const n = got.filter(x => EGGS.some(e => e.id === x)).length, all = n >= EGGS.length;
    sheet(`<div class="egg-sheet"><img class="egg-hero" src="/img/artists/chalkborg/${esc((EGGS.find(e => e.id === id) || EGGS[0]).img.replace('-white', ''))}" alt="">
      <h2 class="title glow-pink">${wear(T(all ? 'You found them all!' : 'You found a Chalkborg!'))}</h2>
      <div class="egg-dots" aria-label="${n} ${esc(T('of'))} ${EGGS.length}">${EGGS.map(e => `<span class="${got.includes(e.id) ? 'on' : ''}"></span>`).join('')}</div>
      <p class="lede" style="color:var(--ink)">${esc(all ? T('All five. Now go find the real ones in Easton\'s alleys.') : `${n} ${T('of')} ${EGGS.length}. ${EGGS.length - n === 1 ? T('One more is hiding somewhere in the app.') : (EGGS.length - n) + ' ' + T('more are hiding around the app.')}`)}</p>
      <div class="btns"><a class="tube-btn" href="/chalkborg/">${esc(T('Meet Chalkborg'))}</a><button class="tube-btn off" type="button" id="egg-done">${esc(T(all ? 'Done' : 'Keep looking'))}</button></div></div>`);
    $('#egg-done').onclick = closeSheet;
    document.querySelectorAll(`[data-egg="${id}"]`).forEach(b => b.classList.add('found'));
    const c = $('#egg-count'); if (c) c.textContent = `${n}/${EGGS.length}`;
  }
  function artistBlock() {
    const t = TO.artist, a = t && artists.find(x => x.id === t.artist);
    if (!a) { const f = artists.find(x => x.featured) || artists[0]; return f ? `<div class="sec">Someone you should know</div>${artistCard(f, true)}` : ''; }
    const month = MONTH_NAMES[Number(t.month.slice(5, 7)) - 1];
    return `<div class="sec">${t.title ? esc(t.title) : `${esc(month)}'s artist takeover <span class="to-tag">Trade</span>`}</div>
      ${artistCard(a, true)}`;
  }

  /* ---------- screens ---------- */
  /* ---------- The One Sheet: every event and every happy hour or special for a day (or the weekend), on one page to share or print ---------- */
  function sheetDays(which) {
    if (which === 'tomorrow') return [addDays(NOW.ymd, 1)];
    if (which === 'weekend') { // today through Sunday when it's already the weekend, else the coming Friday to Sunday
      const dow = NOW.dow, start = dow === 0 || dow >= 5 ? NOW.ymd : addDays(NOW.ymd, 5 - dow);
      const out = []; for (let d = start; ; d = addDays(d, 1)) { out.push(d); if (dowOf(d) === 0) break; } return out;
    }
    return [NOW.ymd];
  }
  function sheetDay(ymd) {
    const dow = dowOf(ymd);
    const evs = occurrences.filter(o => !o.civic && !o.example && o.ymd === ymd).map(o => ({ at: o.start ? toMin(o.start) : -1, html: `<button class="os-row" type="button" data-ev="${esc(o.key)}"><span class="os-t">${o.start ? fmt(o.start) : esc(T('All day'))}</span><span class="os-w"><b>${esc(o.title)}</b><small>${esc(P[o.place] ? P[o.place].name : (o.where || ''))}${o.free ? ' · ' + esc(T('Free')) : ''}</small></span></button>` }));
    const offs = OFFERS.filter(o => o.date === ymd).map(o => ({ at: hm(o.from) ?? -1, html: `<button class="os-row" type="button" data-tab="offers" data-camp="${esc(o.campaign)}"><span class="os-t">${hm(o.from) != null ? fmt(hm(o.from)) : esc(T('All day'))}</span><span class="os-w"><b>${esc(o.title)}</b><small>${esc(o.place && P[o.place] ? P[o.place].name : o.name || '')}${o.price ? ' · ' + esc(o.price) : ''}</small></span></button>` }));
    const all = evs.concat(offs).sort((a, b) => a.at - b.at);
    // a special at a spot whose hours say it's closed that day (a holiday) stays off; today, the ones already over do too
    const bs = bites.filter(b => !b.example && P[b.place] && biteDayOK(b, ymd, dow) && (rangesFor(P[b.place], dow, ymd) ?? [1]).length > 0 && (ymd !== NOW.ymd || biteToday(b))).sort((a, b) => (hm(a.from) ?? 0) - (hm(b.from) ?? 0) || biteName(a).localeCompare(biteName(b)));
    return `<section class="os-day">
      <h3 class="os-date">${esc(dayLabel(ymd))}</h3>
      <div class="os-cols">
        <div><div class="os-h">${esc(T('Events'))}<span>${all.length}</span></div>${all.length ? all.map(x => x.html).join('') : `<p class="os-none">${esc(T('Nothing on the calendar yet.'))}</p>`}</div>
        <div><div class="os-h">${esc(T('Happy hours & specials'))}<span>${bs.length}</span></div>${bs.length ? bs.map(b => `<button class="os-row" type="button" data-bite="${esc(b.id)}"><span class="os-t">${esc(biteHours(b) || T('All day'))}</span><span class="os-w"><b>${esc(biteName(b))}</b><small>${esc(b.offer)}</small></span></button>`).join('') : `<p class="os-none">${esc(T('None listed for this day yet.'))}</p>`}</div>
      </div></section>`;
  }
  function oneSheet() {
    const w = S.osWhich || 'today';
    return `<section class="onesheet">
      <h2 class="title glow-pink">${wear(T('The One Sheet'))}</h2>
      <p class="subtitle">${esc(T('Everything on in Easton, on one page.'))}</p>
      <div class="os-pick">${[['today', 'Today'], ['tomorrow', 'Tomorrow'], ['weekend', 'This weekend']].map(([k, l]) => `<button type="button" aria-pressed="${k === w}" data-os="${k}">${esc(T(l))}</button>`).join('')}</div>
      ${sheetDays(w).map(sheetDay).join('')}
      <div class="btns os-btns"><button class="tube-btn" type="button" id="os-share">${esc(T('Share it'))}</button><button class="tube-btn off" type="button" id="os-print">${esc(T('Print it'))}</button></div>
      <p class="os-foot">${esc(T('Got something on? Add your event or happy hour and it shows up here.'))} <a href="/join/">${esc(T('Add yours'))} →</a></p>
      <p class="os-printurl">littleappleeaston.com</p>
    </section>`;
  }
  function today() {
    const h = Math.floor(NOW.min / 60);
    const hello = h < 5 ? 'Still up, Easton?' : h < 12 ? 'Morning, Easton.' : h < 17 ? 'Afternoon, Easton.' : h < 22 ? 'Evening, Easton.' : 'Still up, Easton?';
    const fun = occurrences.filter(o => !o.civic), todays = fun.filter(o => o.ymd === NOW.ymd);
    // the board: what's on today, then the next few days, each day under its own date
    const BOARD_MAX = 6, upcoming = fun.slice(0, todays.length > BOARD_MAX ? BOARD_MAX : Math.max(5, todays.length)), moreToday = todays.length - upcoming.filter(o => o.ymd === NOW.ymd).length;
    const boardDays = [...new Set(upcoming.map(o => o.ymd))];
    const mine = planItems();
    const openNow = places.filter(p => (p.type === 'food' || p.type === 'shop') && openState(p)?.open).slice(0, 4);
    // after closing time: the first places to open tomorrow, so the section is never empty
    const tmw = (NOW.dow + 1) % 7;
    const firstTomorrow = openNow.length ? [] : places.filter(p => p.type === 'food' || p.type === 'shop')
      .map(p => { const r = rangesFor(p, tmw, addDays(NOW.ymd, 1)); return r && r.length ? { p, at: r[0][0] } : null; }).filter(Boolean)
      .sort((a, b) => a.at - b.at).slice(0, 4);
    // wrapped in blocks so a wide screen (iPad) can set them in two columns without splitting one in half
    return `${heroSign()}
    <div class="slice-anchor"><a class="slice-btn tour-btn" href="#tour"><span class="tb-big">${esc(T('New here?'))}</span>${esc(T('Take the tour'))}&nbsp;→</a><a class="slice-btn" href="/takeovers/#sponsor">${esc(T('Own a little slice of the apple and help keep this app free for Easton + friends'))}</a></div>
    <p class="home-motto">${esc(T('All the good stuff… in one bite.'))}</p>
    ${sponsorLine()}
    <div class="radio-row">${radioButton()}</div>
    <div class="today-cols" data-balance>
    <div class="tcol">
    ${nyeTonight() ? `<div class="tb">${nyeTonight()}</div>` : ''}
    <div class="tb">${skyBox()}</div>
    <div class="tb">${riversBox()}</div>
    <div class="tb"><h2 class="title glow-pink">${wear(hello)}</h2><p class="subtitle">${esc(dayLabel(NOW.ymd).replace('Today · ', ''))} · Here's what's on downtown</p>
    ${mine.length ? `<div class="sec">Your plan</div><div class="list">${mine.map(planRow).join('')}</div>` : ''}
    <div class="enamel board" style="margin-top:20px">
      <div class="board-head glow-yellow">${wear(todays.length ? 'ON TODAY' : 'COMING UP', 3)}</div>
      ${upcoming.length ? boardDays.map(d => `<div class="board-day">${esc(dayLabel(d))}</div>${upcoming.filter(o => o.ymd === d).map(evRow).join('')}`).join('') : '<p class="empty">Quiet week on the calendar so far. Wander anyway; downtown has a way of surprising you.</p>'}
    </div>
    <p class="os-link-row"><a href="#onesheet" class="os-link">${esc(T('The One Sheet: today on one page'))} →</a><a href="#events" class="tag" style="text-decoration:none">${moreToday > 0 ? esc(T('See all') + ' ' + todays.length + ' ' + T('today')) : esc(T('See everything'))} →</a></p></div>
    <div class="tb">${bitesBlock()}</div>
    ${businessBlock() ? `<div class="tb">${businessBlock()}</div>` : ''}
    <div class="tb">${openNow.length ? `<div class="sec">Open right now <a href="#directory">Around town</a></div><div class="list">${openNow.map(placeRow).join('')}</div>`
      : firstTomorrow.length ? `<div class="sec">${esc(T('Open first tomorrow'))} <a href="#directory">Around town</a></div><div class="list">${firstTomorrow.map(x => placeRow(x.p, T('Opens') + ' ' + fmt(x.at))).join('')}</div>`
      : `<div class="sec">Open right now <a href="#directory">Around town</a></div>`}
    <a class="opennote" href="/join/#business"><b>${esc(T('Open right now and not on this list?'))}</b>${esc(T('Tell us your hours and your OPEN sign lights up here.'))}<span>${esc(T('Add your hours →'))}</span></a></div>
    <div class="tb">${marketButton()}</div>
    ${guides.length ? `<div class="tb"><div class="sec">Make a day of it <a href="#guides">See all</a></div><a class="sec-pill wide" href="/takeovers/#dayplan">${esc(T('New day plans every month. $20 secures your business a spot (limited availability).'))}</a><div class="hcards">${guides.map(guideCard).join('')}</div></div>` : ''}
    <div class="tb">${seasonBlock()}</div>
    ${nyeStrip() && !(TO.season && TO.season.theme === 'nye') ? `<div class="tb">${nyeStrip()}</div>` : ''}
    <div class="tb">${honorsBlock()}</div>
    </div>
    <div class="tcol"></div>
    </div>
    ${artistTakeoverBlock() ? `<div class="tb-wide">${artistTakeoverBlock()}</div>` : ''}
    ${TO.featured ? `<div class="tb-wide">${featuredBusinessBlock()}</div>` : ''}
    ${artistTakeoverBlock() ? '' : `<div class="tb-wide">${teaseBlock() || artistBlock()}</div>`}
    <div class="tb-wide">${boardBlock()}</div>
    ${alertsBlock() ? `<div class="tb-wide">${alertsBlock()}</div>` : ''}
    <div class="tb-wide">${sponsorsCard()}</div>
    <div class="tb-wide"><div class="notice">We're just getting started, so you'll see a few <span class="example">Example</span> listings while the real ones come in. Run a business, make things or put on events? <a href="/join/">Get on the map, free</a>.</div></div>
    <div class="today-foot"><p class="empty" style="text-align:center;margin-top:26px">Want the app for a week? <a href="/takeovers/">Take it over</a>.</p><p class="empty" style="text-align:center;margin:0 0 6px;font-size:15px"><a href="#safety">${esc(T('Out late? Good to know'))}&nbsp;→</a></p><p class="empty" style="text-align:center;margin:0 0 6px;font-size:15px"><a href="#tour">${esc(T('New here? Take the tour'))}</a></p><p class="empty" style="text-align:center;margin:0;font-size:15px"><a href="/privacy/">Privacy, in plain words</a> · <a href="/terms/">Terms</a> · <a href="/refunds/">Refunds</a></p></div>
    ${MAKERS}`;
  }

  function eventsScreen() {
    const cats = [['all', 'All'], ['music', 'Music'], ['art', 'Art'], ['family', 'Family'], ['food', 'Food'], ['free', 'Free'], ...(occurrences.some(o => o.civic) ? [['city', 'City Hall']] : [])];
    const list = occurrences.filter(o => S.evCat === 'city' ? o.civic : !o.civic && (S.evCat === 'all' || (S.evCat === 'free' ? o.free : (o.cats || []).includes(S.evCat))));
    const days = [...new Set(list.map(o => o.ymd))];
    const pick = o => S.evCat === 'all' || (S.evCat === 'free' ? o.free : (o.cats || []).includes(S.evCat));
    const lat = S.evCat === 'city' ? [] : later.filter(pick), CAP = 12, shown = S.laterAll ? lat : lat.slice(0, CAP);
    const months = [...new Set(shown.map(o => o.ymd.slice(0, 7)))];
    const laterHtml = lat.length ? `<h3 class="later-head glow-pink">${esc(T('Coming up later'))}</h3><p class="subtitle" style="margin-top:2px">${esc(T('One-time and special events after the next two weeks'))}</p>
      <div class="edays">${months.map(m => `<div class="tb eday"><div class="day"><span class="rusttag">${esc(T(['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][Number(m.slice(5)) - 1]).toUpperCase())}</span></div>
      <div class="list">${shown.filter(o => o.ymd.startsWith(m)).map(laterRow).join('')}</div></div>`).join('')}</div>
      ${lat.length > CAP ? `<div class="btns"><button class="tube-btn off" type="button" data-laterall="1">${esc(S.laterAll ? T('Show fewer') : T('Show all') + ' ' + lat.length)}</button></div>` : ''}` : '';
    return `<h2 class="title glow-pink">${wear("What's on")}</h2><p class="subtitle">The next two weeks, from the Circle down to the river</p>
    <div class="chips chips-wrap" role="group" aria-label="Filter events" style="margin-top:14px">${cats.map(([k, l]) => `<button class="chip" type="button" data-evcat="${k}" aria-pressed="${S.evCat === k}">${l}</button>`).join('')}</div>
    ${S.evCat === 'city' ? `<p class="empty" style="margin-top:4px">${esc(T('Public meetings: City Council, boards and commissions. Open to everyone, mostly at City Hall, 123 S. 3rd St.'))}</p>` : ''}
    ${days.length ? `<div class="edays">${days.map(d => `<div class="tb eday"><div class="day"><span class="rusttag">${esc(dayLabel(d).toUpperCase())}</span></div>
      <div class="list">${list.filter(o => o.ymd === d).map(o => o.repeat ? marketCard(o) : evRow(o)).join('')}</div></div>`).join('')}</div>`
      : '<p class="empty">Nothing like that on the calendar yet. Try another, or check back soon.</p>'}
    ${laterHtml}
    ${(() => { const src = [...new Map(events.filter(e => e.sourceName).map(e => [e.source, e])).values()];
      return src.length ? `<p class="empty" style="font-size:15px">Events come in automatically from the calendars of ${src.map((e, i) => `${i && i === src.length - 1 ? 'and ' : ''}<a href="${esc(SOURCE_PAGES[e.source] || e.url)}" target="_blank" rel="noopener">${esc(e.sourceName)}</a>`).join(src.length > 2 ? ', ' : ' ')}.</p>` : ''; })()}
    <p class="empty">Putting something on? <a href="/join/#event">Add your event, free</a>.</p>`;
  }

  function directory() {
    const segs = [['businesses', 'Businesses'], ['market', 'Market'], ['creatives', 'Creatives'], ['services', 'Services']];
    const q = S.q.trim().toLowerCase();
    const match = (...f) => !q || f.join(' ').toLowerCase().includes(q);
    const ph = { businesses: 'Search shops, food, coffee', market: 'Search the market', creatives: 'Search names or what they do, like portraits', services: 'Search what you need, like nails or a DJ' }[S.seg];
    const none = '<p class="empty">Nobody by that name yet. Try another word.</p>';
    let body = '';
    // Town opens on Downtown + Food & drink the first time; a search still looks everywhere until someone picks a chip
    if (S.seg === 'businesses' && !S.dirSet) { S.dirSet = true; if (S.area === 'all') S.area = 'downtown'; if (S.dirCat === 'all') { S.dirCat = 'food'; S.dirAuto = true; } }
    const auto = S.seg === 'businesses' && S.dirAuto && q;
    if (S.seg === 'businesses') {
      const cats = [['near', 'Near me'], ['all', 'All'], ['food', 'Food & drink'], ['shop', 'Shops'], ['service', 'Services'], ['landmark', 'Landmarks'], ['open', 'Open now']];
      const near = S.dirCat === 'near' && ME.at;
      const list = places.filter(p => ['food', 'shop', 'service', 'landmark', 'outdoors'].includes(p.type) && (auto || inArea(p)) &&
        (auto || S.dirCat === 'all' || S.dirCat === 'near' || (S.dirCat === 'open' ? openState(p)?.open : S.dirCat === 'landmark' ? (p.type === 'landmark' || p.type === 'outdoors') : p.type === S.dirCat)) &&
        match(p.name, p.sub, p.blurb)).sort(near ? (a, b) => (a.lat == null) - (b.lat == null) || metres(ME.at, a) - metres(ME.at, b) || 0 : (a, b) => a.name.localeCompare(b.name));
      body = `${areaChips('data-area')}<div class="chips">${cats.map(([k, l]) => `<button class="chip${k === 'near' ? ' chip-near' : ''}" type="button" data-dircat="${k}" aria-pressed="${S.dirCat === k}">${k === 'near' ? '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M14.5 1.5 1.8 6.9l5.3 1.9 1.9 5.3z" fill="currentColor"/></svg>' : ''}${l}</button>`).join('')}</div>
        ${S.dirCat === 'near' ? nearNote() : ''}
        ${S.area === 'all' && S.dirCat === 'all' && !q ? bridgeButton() : ''}
        ${near && list[0] && walkMin(list[0]) == null ? `<p class="empty">${esc(T("You're a ways from downtown, so these are sorted by distance without walking times."))}</p>` : ''}
        ${list.length || q || S.area === 'all' || S.dirCat !== 'all' ? `<div class="list cols2">${list.length ? list.map(placeRow).join('') : none}</div>` : ''}${areaInvite()}`;
    } else if (S.seg === 'market') {
      // the Easton Public Market: the market itself up top, then everyone inside it
      const m = P.market, list = marketVendors().filter(p => match(p.name, p.sub, p.blurb));
      body = `${m ? `<div class="mkt-head"><img class="mkt-logo" src="/img/biz/easton-public-market.png" alt="${esc(T('Easton Public Market logo'))}">${placeRow(m)}${m.hours ? `<p class="mkt-hours">${hoursText(m)}</p>` : ''}<div class="btns mkt-pol"><button class="tube-btn${BRANDED.market ? '' : ' off'}" type="button" data-polaroid-place="market">${BRANDED.market ? esc(T('Make a Polaroid in their frame')) : 'Make a Polaroid'}</button></div></div>` : ''}
        <div class="sec">${esc(T('Inside the market'))}</div>
        <div class="list cols2">${list.length ? list.map(placeRow).join('') : none}</div>
        <p class="empty area-invite">${esc(T('Have a stand in the market?'))} <a href="/join/#business">${esc(T('Get listed, free'))}&nbsp;→</a></p>`;
    } else if (S.seg === 'services') {
      // Services: independents with no storefront of their own (or a small studio): hair, nails, cleaning, web, social media, legal, DJs.
      // They're places with type 'pro'; the kind of work is in sub, and serves says whether they come to you.
      const cats = [['all', 'All'], ['beauty', 'Hair & beauty'], ['events', 'Events & DJs'], ['business', 'Web, social & legal'], ['home', 'Home & pets'], ['wellness', 'Wellness']];
      const svcFits = (p, c) => { const m = ((p.sub || '') + ' ' + (p.tags || []).join(' ')).toLowerCase();
        return c === 'all' || (c === 'beauty' ? /hair|nail|barber|braid|lash|brow|makeup|make-up|esthetic|skin|wax|beauty|stylist/.test(m)
          : c === 'events' ? /dj|music|band|photo|video|event|wedding|party|cater|planner|bartend/.test(m)
          : c === 'business' ? /web|design|social|market|brand|legal|law|attorney|notary|account|tax|bookkeep|consult|writ|copy|print/.test(m)
          : c === 'home' ? /clean|home|house|handy|repair|organiz|pet|dog|groom|walk|garden|landscap|mov/.test(m)
          : /fitness|train|yoga|massage|wellness|therap|coach|doula|nutrition|reiki|meditat/.test(m)); };
      const list = places.filter(p => p.type === 'pro' && svcFits(p, S.dirCat) && match(p.name, p.sub, p.blurb, p.serves, (p.tags || []).join(' '))).sort((a, b) => (b.top || 0) - (a.top || 0) || a.name.localeCompare(b.name)); // top: pinned first
      body = `<div class="chips">${cats.map(([k, l]) => `<button class="chip" type="button" data-dircat="${k}" aria-pressed="${S.dirCat === k}">${l}</button>`).join('')}</div>
        <p class="lede svc-lede">${esc(T('Independent pros who work around town: stylists, nail techs, cleaners, web designers, social media help, lawyers, DJs and more.'))}</p>
        ${list.length ? `<div class="list cols2">${list.map(placeRow).join('')}</div>` : places.some(p => p.type === 'pro') ? none
          : `<div class="svc-empty enamel"><b>${esc(T('Nobody listed here yet. Be the first.'))}</b><span>${esc(T('Do you cut hair, do nails, clean houses, build websites, run social media, practice law or spin records? List your service, free.'))}</span><a class="tube-btn" href="/join/#service">${esc(T('List your service'))}</a></div>`}
        <p class="empty" style="font-size:15px">${esc(T('Salons, barbers and shops with a storefront are under Businesses.'))} <a href="/join/#service">${esc(T('List your service, free'))}&nbsp;→</a></p>`;
    } else {
      // Creatives: artists and creative services in one place, filtered by what they do or whether they take paid work
      const cats = [['all', 'All'], ['paint', 'Painters'], ['photo', 'Photographers'], ['make', 'Makers'], ['mixed', 'Mixed media'], ['hire', 'Available for hire']];
      const fits = (a, c) => { const m = ((a.medium || '') + ' ' + (a.tags || []).join(' ')).toLowerCase();
        return c === 'all' || (c === 'hire' ? !!a.hire
          : c === 'paint' ? /paint|watercolor|oil|pastel|mural/.test(m)
          : c === 'photo' ? /photo/.test(m)
          : c === 'make' ? /ceramic|sculpt|print|resin|collag|wood|jewel|fiber|textile|glass|macrame/.test(m)
          : /mixed|multidisciplin|illustrat|design/.test(m)); };
      const people = artists.filter(a => fits(a, S.dirCat) && match(a.name, a.medium, a.bio));
      const services = places.filter(p => p.type === 'creative' && fits({ ...p, medium: p.sub, hire: true }, S.dirCat) && match(p.name, p.sub, p.blurb, (p.tags || []).join(' ')));
      body = `<div class="chips">${cats.map(([k, l]) => `<button class="chip" type="button" data-dircat="${k}" aria-pressed="${S.dirCat === k}">${l}</button>`).join('')}</div>
        ${people.length ? `<div class="stack" style="margin-top:8px">${people.map(a => artistCard(a, false)).join('')}</div>` : ''}
        ${services.length ? `<div class="list"${people.length ? ' style="margin-top:18px"' : ''}>${services.map(placeRow).join('')}</div>` : ''}
        ${people.length || services.length ? '' : S.dirCat === 'hire' && !S.q.trim() ? '<p class="empty">Nobody has marked themselves available for hire yet. Creatives can do that on the <a href="/join/#creative">Get Listed form</a>.</p>' : none}
        ${artists.some(a => a.source === 'ace') ? '<p class="empty" style="font-size:15px">Creatives marked ACE are members of the <a href="https://www.eastonart.org/ace-artists" target="_blank" rel="noopener">Arts Community of Easton</a>. On the list? <a href="/join/#creative">Send your photos, links and a few words</a> to fill in your page.</p>' : ''}`;
    }
    return `<h2 class="title glow-pink">${wear('Around town')}</h2>
      <div class="seg seg4" role="group" aria-label="Directory section">${segs.map(([k, l]) => `<button class="enamel" type="button" data-seg="${k}" aria-pressed="${S.seg === k}">${l.toUpperCase()}</button>`).join('')}</div>
      <input class="search" id="dirsearch" type="search" placeholder="${ph}" value="${esc(S.q)}" aria-label="${ph}">
      ${body}
      ${S.seg === 'businesses' ? '<p class="empty" style="font-size:15px">Downtown business listings come from the Easton Main Street Initiative\'s <a href="https://www.shopdowntowneaston.com/" target="_blank" rel="noopener">Shop Downtown Easton</a> directory.</p>' : ''}
      <p class="empty">Someone missing? <a href="/join/">Add a listing, free</a>, or send them the link.</p>`;
  }

  function guidesScreen() {
    if (S.guide && G[S.guide]) {
      const g = G[S.guide], last = g.stops.length - 1;
      return `<button class="backlink" type="button" id="backguides">← ALL PLANS</button>
      <div class="guide-head" style="margin-top:10px">
        <div class="label glow-yellow">${wear(((g.when === 'night' ? 'Night' : 'Day') + ' in Easton').toUpperCase(), 2)}</div>
        <h2 class="glow-pink">${wear(g.title)}</h2>
        <p class="lede" style="color:var(--ink);font-size:18px">${esc(g.intro)}</p>
        <div class="facts"><span>${esc(g.who)}</span><span>${esc(g.time)}</span><span>${esc(g.cost)}</span>${g.example ? '<span>Example plan</span>' : ''}</div>
      </div>
      <ol class="timeline">${g.stops.map((s, i) => { const p = P[s.place]; return `<li${i === last - 1 ? ' class="dead-tube"' : ''}>
        <span class="ring${i === last ? ' dead' : ''}">${i + 1}</span><span class="time glow-pink" style="padding-top:5px">${(() => { const v = toMin(s.at); return `${Math.floor(v / 60) % 12 || 12}:${String(v % 60).padStart(2, '0')}`; })()}</span>
        <div style="min-width:0"><button class="stop" type="button" data-place="${esc(p.id)}">${esc(p.name)}</button>${s.paid ? ` <span class="to-tag">${esc(T('Paid spot'))}</span>` : ''}<p>${esc(s.note)}</p></div></li>`; }).join('')}</ol>
      <div class="btns"><button class="tube-btn" type="button" data-route="${esc(g.id)}">Show the route</button><button class="tube-btn off" type="button" data-postcard="${esc(g.id)}">Send as a postcard</button></div>`;
    }
    const day = guides.filter(g => g.when !== 'night'), night = guides.filter(g => g.when === 'night');
    return `<h2 class="title glow-pink">${wear("Day or night, Easton's yours")}</h2><p class="lede">Plans you can walk, from the first coffee to the last light on the river. Each one maps its own route.</p>
      ${day.length ? `<div class="sec">While the sun's up</div><div class="gridguides">${day.map(guideCard).join('')}</div>` : ''}
      ${night.length ? `<div class="sec">After dark</div><div class="gridguides">${night.map(guideCard).join('')}</div>` : ''}
      <figure class="mancha"><img src="/img/mancha-chalk.png" alt="Mancha, drawn in chalk, holding a paintbrush in her mouth" width="412" height="442"><figcaption>Make sure you say hi to Mancha!</figcaption></figure>`;
  }

  /* ---------- map ---------- */
  let map = null, layer = null, meLayer = null;
  function renderMe() {
    if (!map || !meLayer) return;
    meLayer.clearLayers();
    if (!ME.at) return;
    if (ME.at.acc && ME.at.acc < 400) L.circle([ME.at.lat, ME.at.lng], { radius: ME.at.acc, color: '#3E8EDE', weight: 1, opacity: .5, fillOpacity: .1, interactive: false }).addTo(meLayer);
    L.marker([ME.at.lat, ME.at.lng], { icon: L.divIcon({ className: '', html: '<div class="me-dot"></div>', iconSize: [22, 22], iconAnchor: [11, 11] }), title: T('You are here'), zIndexOffset: 2000, keyboard: false }).bindTooltip(T('You are here')).addTo(meLayer);
    const lb = document.querySelector('.locate-btn'); lb && lb.classList.add('on');
  }
  function centreMe() {
    renderMe();
    const far = !L.latLngBounds([[40.66, -75.26], [40.72, -75.17]]).contains([ME.at.lat, ME.at.lng]);
    if (far) return meMsg(T("You're outside downtown Easton, so the map stays here."));
    map.setView([ME.at.lat, ME.at.lng], Math.max(map.getZoom(), 17));
  }
  function meMsg(txt) {
    const card = $('#mapcard');
    card.innerHTML = `<p style="margin:0">${esc(txt || (ME.state === 'denied' ? T("Location is off for Little Apple. Turn it on in your phone's settings for this browser, then tap the button again.") : T("This phone couldn't find where you are just now. Try again in a moment.")))}</p><div class="btns" style="margin-top:10px"><button class="tube-btn off" type="button" id="closecard">OK</button></div>`;
    card.hidden = false;
  }
  function ensureMap() {
    if (map || !window.L) return;
    map = L.map('map', { zoomControl: false, maxBounds: [[40.66, -75.26], [40.72, -75.17]], minZoom: 13 }).setView(CENTRE, 16);
    L.control.zoom({ position: 'topright' }).addTo(map);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(map);
    layer = L.layerGroup().addTo(map);
    meLayer = L.layerGroup().addTo(map);
    const Loc = L.Control.extend({ options: { position: 'topright' }, onAdd() {
      const b = L.DomUtil.create('button', 'locate-btn'); b.type = 'button'; b.title = T('Show where I am'); b.setAttribute('aria-label', T('Show where I am'));
      b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4" fill="currentColor"/><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 1v4M12 19v4M1 12h4M19 12h4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
      L.DomEvent.disableClickPropagation(b);
      L.DomEvent.on(b, 'click', () => { if (ME.at) return centreMe(); b.classList.add('busy'); locate(() => { b.classList.remove('busy'); if (ME.at) centreMe(); else meMsg(); }); });
      return b; } });
    new Loc().addTo(map);
    map.on('click', e => {
      if (!S.pick) return;
      const card = $('#mapcard');
      card.innerHTML = `<h4 class="glow-yellow">Pin location</h4><p>Copy these into the listing's lat and lng.</p><div class="coords">${e.latlng.lat.toFixed(5)}, ${e.latlng.lng.toFixed(5)}</div>`;
      card.hidden = false;
    });
  }
  function renderMap(fit) {
    ensureMap();
    const route = S.route && G[S.route];
    const filters = [['all', 'All'], ['food', 'Food'], ['shop', 'Shops'], ['service', 'Services'], ['landmark', 'Landmarks'], ['creative', 'Creative'], ['outdoors', 'Outdoors']];
    $('#mapbar').innerHTML = route
      ? `<div class="routebar"><b class="glow-pink">${wear(route.title)}</b><button class="tube-btn off" style="min-height:38px;padding:0 14px;font-size:11px" type="button" id="clearroute">Clear route</button></div>`
      : `${areaChips('data-maparea')}<div class="chips">${filters.map(([k, l]) => `<button class="chip" type="button" data-mapcat="${k}" aria-pressed="${S.mapCat === k}">${l}</button>`).join('')}</div>${S.area === 'pburg' ? walkLine() : ''}`;
    const card = $('#mapcard'), sel = S.sel && P[S.sel];
    if (sel) {
      const o = openState(sel);
      card.innerHTML = `<h4 class="glow-pink">${wear(sel.name)}</h4><p>${esc(sel.sub)}${sel.addr ? ' · ' + esc(shortAddr(sel.addr)) : ''}${o ? ' · ' + esc(o.txt) : ''}${exTag(sel)}${TO.featured && TO.featured.place === sel.id ? ` <span class="feat-tag">${esc(T('Business of the week'))}</span>` : ''}</p>
        <div class="btns" style="margin-top:0"><button class="tube-btn" type="button" data-place="${esc(sel.id)}">Details</button>
        <a class="tube-btn off" href="${dirLink(sel.addr)}" target="_blank" rel="noopener" data-pk="dir" data-pl="${esc(sel.id)}">Directions</a>
        <button class="tube-btn off" type="button" id="closecard">Close</button></div>`;
      card.hidden = false;
    } else if (!S.pick) card.hidden = true;
    if (!map) return;
    renderMe();
    layer.clearLayers();
    if (route) {
      const pts = route.stops.map(s => P[s.place]).filter(p => p && p.lat != null);
      const ll = pts.map(p => [p.lat, p.lng]);
      L.polyline(ll, { color: '#C42020', weight: 9, opacity: .3 }).addTo(layer);
      L.polyline(ll, { color: '#F4E2CE', weight: 3, className: 'neon-route' }).addTo(layer);
      pts.forEach((p, i) => L.marker([p.lat, p.lng], {
        icon: L.divIcon({ className: '', html: `<div class="pin-num">${i + 1}</div>`, iconSize: [30, 30], iconAnchor: [15, 15] }), title: p.name
      }).on('click', () => { S.sel = p.id; renderMap(); }).addTo(layer));
      if (fit && pts.length) map.fitBounds(ll, { padding: [50, 50], maxZoom: 17 });
    } else {
      const shown = places.filter(p => p.lat != null && inArea(p) && (S.mapCat === 'all' || p.type === S.mapCat || (S.mapCat === 'service' && p.type === 'pro')));
      if (S.area === 'pburg') {   // the walk over from Centre Square, drawn like a guide's route, with both ends marked
        L.polyline(BRIDGE_WALK, { color: '#C42020', weight: 9, opacity: .3, interactive: false }).addTo(layer);
        L.polyline(BRIDGE_WALK, { color: '#F4E2CE', weight: 3, dashArray: '2 8', lineCap: 'round', className: 'neon-route', interactive: false }).addTo(layer);
        [[BRIDGE_WALK[0], T('Centre Square')], [BRIDGE_WALK[2], T('Union Square · P’burg')]].forEach(([ll, name], i) => L.marker(ll, {
          icon: L.divIcon({ className: '', html: `<div class="walk-end${i ? ' far' : ''}"><i></i><span>${esc(name)}</span></div>`, iconSize: [16, 16], iconAnchor: [8, 8] }), interactive: false, keyboard: false
        }).addTo(layer));
        if (S.fitArea) { S.fitArea = false; map.fitBounds([...BRIDGE_WALK, ...shown.map(p => [p.lat, p.lng])], { padding: [60, 60], maxZoom: 17 }); }
      }
      if (S.fitArea && shown.length) { S.fitArea = false; map.fitBounds(shown.map(p => [p.lat, p.lng]), { padding: [40, 40], maxZoom: 17 }); }
      else if (S.fitArea && AREA_CENTER[S.area]) { S.fitArea = false; map.setView(AREA_CENTER[S.area], 16); }   // nobody listed there yet: still go look
      shown.forEach(p => {
        const on = S.sel === p.id;
        // the featured business gets a bigger pin with its logo, a gold ring and a "Featured" ribbon, drawn on top
        if (TO.featured && TO.featured.place === p.id) {
          const fs = on ? 60 : 50;
          return L.marker([p.lat, p.lng], {
            icon: L.divIcon({ className: '', html: `<div class="pin-feat${on ? ' sel' : ''}">${p.logo ? `<img src="${esc(p.logo)}" alt="">` : `<b>${esc(initials(p.name))}</b>`}<span>${esc(T('Featured'))}</span></div>`, iconSize: [fs, fs], iconAnchor: [fs / 2, fs / 2] }),
            title: p.name + ' · ' + T('Business of the week'), keyboard: true, zIndexOffset: 1000
          }).bindTooltip(p.name + ' · ' + T('Business of the week')).on('click', () => { S.sel = p.id; renderMap(); }).addTo(layer);
        }
        const size = on ? 28 : 20;
        L.marker([p.lat, p.lng], {
          icon: L.divIcon({ className: '', html: `<div class="pin${on ? ' sel' : ''}" style="color:${pinColor(p)}"></div>`, iconSize: [size, size], iconAnchor: [size / 2, size / 2] }),
          title: p.name, keyboard: true
        }).bindTooltip(p.name).on('click', () => { S.sel = p.id; renderMap(); }).addTo(layer);
      });
      if (fit && sel && sel.lat != null) map.setView([sel.lat, sel.lng], Math.max(map.getZoom(), 17));
    }
  }

  /* ---------- sheets ---------- */
  /* ---------- visitor counter ----------
     Counts screen views and what people open, for the stats page (/stats/). Nothing personal is sent: just the screen
     or the listing's id, and once a day a "new visitor today" mark that this phone remembers by date. Visiting with
     ?nocount once stops this phone from being counted (for the owner); ?count turns it back on. */
  const COUNT = (() => { try {
    if (/[?&]nocount\b/.test(location.search)) localStorage.setItem('confluence-nocount', '1');
    if (/[?&]count\b/.test(location.search)) localStorage.removeItem('confluence-nocount');
    return localStorage.getItem('confluence-nocount') !== '1';
  } catch (e) { return true; } })();
  function track(data) {
    if (!COUNT || !navigator.sendBeacon) return;
    try {
      const day = NOW.ymd;
      if (localStorage.getItem('confluence-seen') !== day) { localStorage.setItem('confluence-seen', day); data = { ...data, n: 1 }; }
    } catch (e) {}
    try { navigator.sendBeacon('/api/hit', new Blob([JSON.stringify(data)], { type: 'text/plain' })); } catch (e) {}
  }
  // printed QR codes (window signs, cards) open the app with ?from=where; count the scan once, then tidy the address
  try {
    const from = new URLSearchParams(location.search).get('from');
    if (from && /^[a-z0-9-]{1,40}$/i.test(from) && from !== 'littleapple') {
      track({ k: 'scan', id: from.toLowerCase() });
      const u = new URL(location.href); u.searchParams.delete('from'); history.replaceState(history.state, '', u.pathname + u.search + u.hash);
    }
  } catch (e) {}
  /* ---------- near me ----------
     The phone's location, asked for only when someone taps "Near me" or the map's locate button. It stays on the phone:
     it's used to sort by distance and show walking minutes, and never sent anywhere. Once allowed, it's used on the
     next visit too (the phone remembers the permission; we only remember that it was given). */
  const ME = { at: null, state: 'off', watch: null };
  const metres = (a, b) => { const r = Math.PI / 180, x = (b.lng - a.lng) * r * Math.cos((a.lat + b.lat) / 2 * r), y = (b.lat - a.lat) * r; return Math.sqrt(x * x + y * y) * 6371e3; };
  // walking minutes at an easy downtown pace (about 80 m a minute, plus a little for corners); none past 3 km
  function walkMin(p) {
    if (!ME.at || !p || p.lat == null) return null;
    const m = metres(ME.at, p);
    return m > 3000 ? null : Math.max(1, Math.round(m * 1.2 / 80));
  }
  const walkTxt = p => { const w = walkMin(p); return w == null ? '' : `${w} ${T('min walk')}`; };
  function locate(then) {
    if (!navigator.geolocation) { ME.state = 'none'; then && then(); return; }
    if (ME.watch != null) { then && then(); return; }
    ME.state = 'asking';
    let first = true;
    ME.watch = navigator.geolocation.watchPosition(pos => {
      const at = { lat: pos.coords.latitude, lng: pos.coords.longitude, acc: pos.coords.accuracy };
      const moved = !ME.at || metres(ME.at, at) > 25;
      ME.at = at; ME.state = 'on';
      try { localStorage.setItem('confluence-near', '1'); } catch (e) {}
      if (first) { first = false; then && then(); }
      else if (moved) { if (S.tab === 'map') renderMe(); else if (S.tab === 'directory' && S.dirCat === 'near') render(true); }
    }, err => {
      ME.state = err.code === 1 ? 'denied' : 'none'; ME.watch && navigator.geolocation.clearWatch(ME.watch); ME.watch = null;
      if (err.code === 1) try { localStorage.removeItem('confluence-near'); } catch (e) {}
      if (first) { first = false; then && then(); }
    }, { enableHighAccuracy: true, maximumAge: 30000, timeout: 15000 });
  }
  // allowed before? start quietly, so walking minutes show without asking again
  try { if (localStorage.getItem('confluence-near') === '1' && navigator.permissions) navigator.permissions.query({ name: 'geolocation' }).then(r => { if (r.state === 'granted') locate(() => { if (S.tab === 'directory') render(true); else if (S.tab === 'map') renderMe(); }); }).catch(() => {}); } catch (e) {}
  const nearNote = () => ME.state === 'denied' ? `<p class="empty">${esc(T("Location is off for Little Apple. To sort by distance, turn it on in your phone's settings for this browser, then tap Near me again."))}</p>`
    : ME.state === 'none' ? `<p class="empty">${esc(T("This phone couldn't find where you are just now. Try again in a moment."))}</p>`
    : ME.state === 'asking' ? `<p class="empty">${esc(T('Finding where you are…'))}</p>` : '';

  /* ---------- tap to call ---------- */
  const telHref = ph => { const d = String(ph || '').replace(/[^\d+]/g, ''); return d.length >= 10 ? 'tel:' + (d.length === 10 ? '+1' + d : d) : null; };

  /* ---------- add to calendar ----------
     Android opens Google Calendar with the event filled in; everything else gets a calendar file (iPhone offers
     "Add to Calendar" right away). Times are Easton time. */
  function calLink(o) {
    const p = P[o.place], where = p ? (p.addr && p.addr.startsWith(p.name) ? p.addr : [p.name, p.addr].filter(Boolean).join(', ')) : (o.where || 'Easton, PA');
    const start = o.start || '09:00', end = o.end && toMin(o.end) > toMin(start) ? o.end : fmtHm(Math.min(toMin(start) + 120, 23 * 60 + 59));
    const stamp = hm => o.ymd.replace(/-/g, '') + 'T' + hm.replace(':', '') + '00';
    const desc = [o.desc, o.url, 'From Little Apple Easton · littleappleeaston.com'].filter(Boolean).join('\n\n');
    if (/android/i.test(navigator.userAgent)) return 'https://calendar.google.com/calendar/render?' + new URLSearchParams({ action: 'TEMPLATE', text: o.title, dates: stamp(start) + '/' + stamp(end), ctz: 'America/New_York', location: where, details: desc });
    return '/api/ics?' + new URLSearchParams({ t: o.title, s: stamp(start), e: stamp(end), l: where, d: desc.slice(0, 900), id: o.key });
  }
  const fmtHm = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

  let trackedTab = null;
  function sheet(html) {
    $('#sheetroot').innerHTML = slim(`<div class="scrim" id="scrim"><div class="sheet enamel" role="dialog" aria-modal="true"><button class="sheet-close" type="button" id="sheetclose" aria-label="Close">×</button><div class="sheet-body"><div class="grab"></div>${html}</div></div></div>`);
    const f = $('#sheetroot .sheet button, #sheetroot .sheet a'); f && f.focus({ preventScroll: true });
  }
  const closeSheet = () => { $('#sheetroot').innerHTML = ''; };
  const rivets = '<span class="rivet" style="left:12px;top:12px"></span><span class="rivet" style="right:12px;top:12px"></span><span class="rivet" style="left:12px;bottom:12px"></span><span class="rivet" style="right:12px;bottom:12px"></span>';
  // the other days an event on a few set dates happens, still to come
  function moreDates(o) {
    const up = (Array.isArray(o.dates) ? o.dates : []).filter(d => d >= NOW.ymd);
    if (up.length < 2) return '';
    const short = d => { const x = ymdDate(d); return `${DAY_NAMES[x.getUTCDay()].slice(0, 3)} ${MONTHS[x.getUTCMonth()].slice(0, 3)} ${x.getUTCDate()}`; };
    return `<dt>${esc(T('Dates'))}</dt><dd>${up.map(d => d === o.ymd ? `<b>${esc(short(d))}</b>` : esc(short(d))).join(' · ')}</dd>`;
  }
  // "15708724882" or "5708724882" as typed on a form reads as (570) 872-4882; anything else stays as they wrote it
  const showPhone = ph => { const d = String(ph).replace(/^\+?1(?=\d{10}$)/, ''); return /^\d{10}$/.test(d) ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : ph; };
  function evSheet(key) {
    const o = findOcc(key); if (!o) return;
    track({ k: 'event', id: o.id });
    const p = P[o.place], on = saved.has(key);
    sheet(`<div class="signboard">${rivets}<div class="name glow-pink">${wear(o.title)}</div>
      <div class="kind glow-yellow">${esc(dayLabel(o.ymd).replace('Today · ', 'Today, ').replace('Tomorrow · ', 'Tomorrow, '))}</div></div>
      ${o.photo ? `<img src="${esc(o.photo)}" alt="" style="display:block;width:100%;max-height:52vh;object-fit:contain;border:3px solid var(--rust-dark);margin:0 0 12px">` : ''}
      ${o.example ? '<span class="example">Example event</span>' : ''}
      <dl class="meta"><dt>When</dt><dd>${fmt(o.start)}${o.end ? '–' + fmt(o.end) : ''}</dd>
      ${moreDates(o)}
      ${p ? `<dt>Where</dt><dd>${esc(p.name)}${p.addr ? ', ' + esc(shortAddr(p.addr)) : ''}</dd>` : o.where ? `<dt>Where</dt><dd>${esc(o.where)}</dd>` : ''}
      <dt>Cost</dt><dd>${o.free ? 'Free' : esc(o.price || 'See details')}</dd>
      ${o.url ? `<dt>More</dt><dd><a href="${esc(o.url)}" target="_blank" rel="noopener">${o.sourceName ? 'See it on ' + esc(o.sourceName) : esc(o.url.replace(/^https?:\/\//, ''))}</a></dd>` : ''}</dl>
      <p class="blurb">${esc(o.desc)}</p>
      <div class="btns">${o.host && P[o.host] ? `<button class="tube-btn wide" type="button" data-place="${esc(o.host)}">${esc(T('See'))} ${esc(P[o.host].name)}</button>` : ''}<button class="tube-btn wide" type="button" data-save="${esc(key)}">${on ? 'Take off my plan' : 'Add to my plan'}</button>
      <a class="tube-btn off" href="${esc(calLink(o))}" data-cal="${esc(o.id)}"${/^https/.test(calLink(o)) ? ' target="_blank" rel="noopener"' : ''}>${esc(T('Add to calendar'))}</a>
      ${p && p.lat != null ? `<button class="tube-btn off" type="button" data-showmap="${esc(p.id)}">On the map</button>` : ''}
      <button class="tube-btn${(o.frame && BRANDED[o.frame]) || frameFor(P[o.place]) ? '' : ' off'}" type="button" data-polaroid-ev="${esc(key)}">${(o.frame && BRANDED[o.frame]) || frameFor(P[o.place]) ? esc(T('Make a Polaroid in their frame')) : 'Make a Polaroid'}</button></div>`);
  }
  function placeSheet(id, adding = false) {
    const p = P[id]; if (!p) return;
    if (!adding) track({ k: 'place', id });
    const o = openState(p), evs = occurrences.concat(later).filter(x => x.place === id || x.host === id).slice(0, 4);
    // a spot taking over this week shows its three photos at the top (takeovers.json, businesses[].photos)
    const tk = (TO.businesses || []).find(b => b.place === id && (b.photos || []).length), tkPics = tk ? tk.photos.filter(x => x && x.img).slice(0, 3) : [];
    sheet(`<div class="signboard">${rivets}<div class="name glow-pink">${wear(p.name)}</div>
        <div class="kind glow-yellow">${wear(p.sub.toUpperCase(), 5)}</div></div>
      ${tkPics.length ? `<div class="tk-photos n${tkPics.length}">${tkPics.map((x, i) => `<img src="${esc(x.img)}" alt="${esc(x.alt || '')}"${i ? ' loading="lazy"' : ''}>`).join('')}<span class="tk-flag">${esc(T('This week’s takeover'))}</span></div>` : ''}
      ${p.photo ? `<img src="${esc(p.photo)}" alt="" style="width:100%;border:3px solid var(--rust-dark);margin-bottom:12px">` : p.logo ? `<img src="${esc(p.logo)}" alt="${esc(p.name)} logo" style="display:block;width:120px;height:120px;margin:4px auto 12px">` : ''}
      ${(p.photos || []).length ? `<div class="sheet-photos">${p.photos.map(u => `<img src="${esc(u)}" alt="" loading="lazy">`).join('')}</div>` : ''}
      ${o ? `<div class="statusline">${o.open ? '<span class="open-sign">OPEN</span>' : '<span class="closed-sign">CLOSED</span>'}${lateSign(p)}<span class="tag">${esc(o.txt.toUpperCase())}${p.price ? ' · ' + p.price : ''}</span></div>` : ''}
      ${walkTxt(p) ? `<p class="walk-line"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M14.5 1.5 1.8 6.9l5.3 1.9 1.9 5.3z" fill="currentColor"/></svg>${esc(walkTxt(p))} ${esc(T('from you'))}</p>` : ''}
      ${p.example ? '<p style="margin:12px 0 0"><span class="example">Example listing</span></p>' : ''}
      ${isVerified(p) ? `<p class="v-line">${vBadge()}<span><b>${esc(T('Verified'))}</b> · ${esc(T('details from the business itself'))}${vWhen(p) ? ' · ' + esc(vWhen(p)) : ''}</span></p>`
        : p.example ? '' : `<p class="v-line off">${esc(T(p.type === 'pro' ? 'Is this you?' : 'Is this your business?'))} <a href="${esc(claimLink(p, p.type === 'pro' ? 'service' : 'business'))}">${esc(T('Get verified'))}</a>. ${esc(T(p.type === 'pro' ? 'Add your photos, links and rates. It’s free.' : 'Add your hours, photos and logo. It’s free.'))}</p>`}
      ${!p.hours && !p.example && ['food', 'shop', 'service'].includes(p.type) ? `<button class="hrs-help" type="button" data-hrs="${esc(id)}"><b>${esc(T('Know when they’re open?'))}</b><span>${esc(T('We don’t have their hours yet. Help us fill them in'))} →</span></button>` : ''}
      ${p.inMarket && P.market ? `<button class="mkt-link" type="button" data-place="market">${marketTag}<span>${esc(T('Inside the Easton Public Market'))}&nbsp;→</span></button>` : ''}
      ${bitesFor(id).length ? `<div class="sec bites-sec" style="margin-top:18px">${esc(T('Small Bites'))}</div><div class="bites">${bitesFor(id).map(b => biteTicket(b, false)).join('')}</div>` : ''}
      ${p.blurb ? `<p class="blurb">${esc(p.blurb)}</p>` : ''}
      ${notes.some(n => n.place === id) ? `<div class="sec" style="margin-top:18px">${esc(T('On the bulletin board'))}</div><div class="pinboard in-sheet"><div class="slips">${notes.filter(n => n.place === id).map(noteSlip).join('')}</div></div>` : ''}
      ${p.example ? '' : `<button class="pb-more" type="button" data-note="${esc(id)}">${esc(T('Pin a note about this spot'))} →</button>`}
      <dl class="meta">${p.serves ? `<dt>${esc(T('Works'))}</dt><dd>${esc(T(p.serves))}</dd>` : ''}${p.addr ? `<dt>Address</dt><dd>${esc(shortAddr(p.addr))}</dd>` : ''}
        ${p.hours ? `<dt>Hours</dt><dd>${hoursText(p)}${isVerified(p) || p.example || !['food', 'shop', 'service'].includes(p.type) ? '' : `<button class="hrs-off" type="button" data-hrs="${esc(id)}">${esc(T('Hours look off? Tell us'))}</button>`}</dd>` : ''}
        ${p.tags ? `<dt>Offers</dt><dd>${esc(p.tags.join(', '))}</dd>` : ''}
        ${p.rate ? `<dt>Rates</dt><dd>${esc(p.rate)}</dd>` : ''}
        ${p.phone ? `<dt>Phone</dt><dd>${telHref(p.phone) ? `<a href="${telHref(p.phone)}" data-call="${esc(p.id)}">${esc(showPhone(p.phone))}</a>` : esc(p.phone)}</dd>` : ''}
        ${p.url ? `<dt>Web</dt><dd><a href="${esc(p.url)}" target="_blank" rel="noopener" data-pk="web" data-pl="${esc(p.id)}">${esc(p.url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''))}</a></dd>` : ''}</dl>
      ${id === 'market' && marketVendors().length ? `<div class="sec" style="margin-top:20px">${esc(T('Inside the market'))}</div><div class="list">${marketVendors().map(v => placeRow(v)).join('')}</div>` : ''}
      ${evs.length ? `<div class="sec" style="margin-top:20px">${evs.some(x => x.host === id) ? 'Next dates' : 'Coming up here'}</div><div class="list">${evs.map(x => laterRow(x, true)).join('')}</div>` : ''}
      ${stopBlock(p, adding)}
      <div class="btns">${p.addr ? `<a class="tube-btn" href="${dirLink(p.addr)}" target="_blank" rel="noopener" data-pk="dir" data-pl="${esc(p.id)}">Directions</a>` : ''}
        ${telHref(p.phone) ? `<a class="tube-btn off" href="${telHref(p.phone)}" data-call="${esc(p.id)}">${esc(T('Call'))}</a>` : ''}
        ${p.lat != null ? `<button class="tube-btn off" type="button" data-showmap="${esc(p.id)}">On the map</button>` : ''}
        ${p.addr ? `<a class="tube-btn off" href="${dirLink(p.addr, 'apple')}" target="_blank" rel="noopener" data-pk="dir" data-pl="${esc(p.id)}">Apple Maps</a>` : ''}
        <button class="tube-btn${frameFor(p) ? '' : ' off'}" type="button" data-polaroid-place="${esc(p.id)}">${frameFor(p) ? esc(T('Make a Polaroid in their frame')) : 'Make a Polaroid'}</button></div>`);
    sheetEgg(id);
  }
  // a sponsor's own art (takeovers.json sponsors[].gallery), shown on their artist page and in their spot on Today
  // an artist's own mini website, made by Little Apple (takeovers.json sponsors: site)
  const artOwn = id => artists.find(a => a.id === id) || {}; // an artist entry can carry its own site, where and gallery
  const artSite = id => { const sp = TO.supporters.find(s => s.artist === id && s.site); return sp ? sp.site : (artOwn(id).site || ''); };
  // an email typed in a listing's Web box is saved as https://name@host: show it as an email
  const mailIn = v => { const s = String(v || '').trim().replace(/^(mailto:|https?:\/\/)/i, '').replace(/\/$/, ''); return /^[^\s@\/:]+@[^\s@\/]+\.[^\s@\/]+$/.test(s) ? s : ''; };
  const artWhere = id => { const sp = TO.supporters.find(s => s.artist === id && Array.isArray(s.where)); return (sp ? sp.where : artOwn(id).where || []).filter(w => w && P[w.place]); };
  const artGallery = id => { const sp = TO.supporters.find(s => s.artist === id && Array.isArray(s.gallery)); return (sp ? sp.gallery : artOwn(id).gallery || []).filter(x => x && x.img); };
  // every sponsor in one card: the spotlight sponsor up top, then the whole thank-you list and the way to join it
  // a single small line on the wall, no card: who keeps the app free, and the way to join them
  function sponsorsCard() {
    const names = TO.supporters.filter(x => !x.house).map(x => spName(x, 'sm-name'));
    return `<p class="spons-mini" id="sponsors"><span class="sm-k">${esc(T('Kept free by'))}</span>
      ${names.length ? names.join('<i> · </i>') + '<i> · </i>' : ''}<a class="sm-join" href="/takeovers/#sponsor">${esc(T(names.length ? 'Own a slice' : 'Own a slice and keep Little Apple free'))} →</a></p>`;
  }
  function spotlightBlock() {
    const sp = TO.supporters.find(s => s.spotlight && s.artist && artists.some(a => a.id === s.artist)); if (!sp) return '';
    const a = artists.find(x => x.id === sp.artist), g = artGallery(a.id);
    return `<section class="spotlight enamel" data-sp="${esc(spId(sp))}">
      <div class="bf-head"><div class="frame">${artistArt(a)}</div>
        <div style="min-width:0"><span class="botw-tag">${esc(T(sp.spotlightTag || 'Thank you'))}</span><div class="who glow-pink">${wear(sp.name)}</div>
          ${a.medium ? `<div class="med">${esc(a.medium)}</div>` : ''}
          <p>${esc(T('Thank you for helping keep Little Apple free for Easton.'))}</p>
          <button class="bf-link" type="button" data-artist="${esc(a.id)}">${esc(T('See her work'))} →</button>
          ${artSite(a.id) ? `<a class="bf-link" href="${esc(artSite(a.id))}">${esc(T('Visit her website'))} →</a>` : ''}
          ${BRANDED[a.id] ? `<button class="bf-link" type="button" data-polaroid-artist="${esc(a.id)}">${esc(T('Make a Polaroid in her frame'))} →</button>` : ''}</div>
        ${sp.pocket ? `<a class="sl-pocket" href="${esc(sp.pocket.href)}" aria-label="${esc(T(sp.pocket.title))}: ${esc(T(sp.pocket.text))}"><img src="${esc(sp.pocket.img)}" alt="" loading="lazy"><b>${esc(T(sp.pocket.title))}</b><span>${esc(T('Four quarters, tiny art'))} →</span></a>` : ''}</div>
      ${g.length ? `<div class="sl-strip" role="region" aria-label="${esc(T('Art by') + ' ' + sp.name)}" tabindex="0">${g.map((x, i) => `<button type="button" class="sl-art" data-art="${i}" data-artfor="${esc(a.id)}"><img src="${esc(x.img)}" alt="${esc(x.alt || '')}" loading="lazy"></button>`).join('')}</div>
        <p class="sl-hint">${esc(T('Swipe for more. Tap one to see it big.'))}</p>` : ''}
    </section>`;
  }
  // full-screen look at one piece, with arrows and swipe
  function artView(id, i) {
    const g = artGallery(id), a = artists.find(x => x.id === id); if (!g.length) return;
    i = (i + g.length) % g.length;
    let el = $('#artview'); if (!el) { el = document.createElement('div'); el.id = 'artview'; document.body.appendChild(el); }
    el.innerHTML = `<div class="av" role="dialog" aria-modal="true" aria-label="${esc(a ? a.name : '')}">
      <button class="av-close" type="button" data-avclose="1" aria-label="Close">×</button>
      <img src="${esc(g[i].img)}" alt="${esc(g[i].alt || '')}">
      <div class="av-bar">${g.length > 1 ? `<button type="button" class="av-go" data-art="${i - 1}" data-artfor="${esc(id)}" aria-label="Previous">‹</button>` : ''}
        <span>${esc(T('Art by'))} ${esc(TO.supporters.find(s => s.artist === id).name)} · ${i + 1} / ${g.length}</span>
        ${g.length > 1 ? `<button type="button" class="av-go" data-art="${i + 1}" data-artfor="${esc(id)}" aria-label="Next">›</button>` : ''}</div></div>`;
    const img = el.querySelector('img'); let x0 = null;
    img.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
    img.addEventListener('touchend', e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 40) artView(id, i + (dx < 0 ? 1 : -1)); });
    el.querySelector('.av-close').focus({ preventScroll: true });
  }
  const closeArt = () => { const el = $('#artview'); if (el) el.remove(); };
  document.addEventListener('keydown', e => { if (!$('#artview')) return; const b = $('#artview .av-go:last-of-type'), p = $('#artview .av-go');
    if (e.key === 'Escape') { e.stopPropagation(); closeArt(); } else if (e.key === 'ArrowRight' && b) b.click(); else if (e.key === 'ArrowLeft' && p) p.click(); }, true);
  function artistSheet(id) {
    const a = artists.find(x => x.id === id); if (!a) return;
    track({ k: 'artist', id });
    sheet(`<div style="text-align:center"><div class="caps glow-yellow" style="font-size:12px">${wear('SOMEONE YOU SHOULD KNOW', 4)}</div>
      <div class="frame" style="margin:18px auto 0;max-width:280px">${artistArt(a)}</div>
      <div class="glow-pink" style="font-family:var(--script);font-size:46px;line-height:1.05;margin-top:20px">${wear(a.name)}</div>
      <div class="caps" style="font-size:12px;color:var(--rust-light);margin-top:8px">${esc(a.medium)}</div>
      ${a.example ? '<p style="margin:10px 0 0"><span class="example">Example artist</span></p>' : ''}
      ${isVerified(a) ? `<p class="v-line" style="justify-content:center">${vBadge()}<span><b>${esc(T('Verified'))}</b> · ${esc(T('details from the artist'))}${vWhen(a) ? ' · ' + esc(vWhen(a)) : ''}</span></p>` : ''}</div>
      ${(a.about || [a.bio]).map(t => `<p class="blurb" style="text-align:center">${esc(t)}</p>`).join('')}
      ${artGallery(a.id).length ? `<div class="sec" style="margin-top:6px">${esc(T('The work'))}</div><div class="art-grid">${artGallery(a.id).map((x, i) => `<button type="button" class="sl-art" data-art="${i}" data-artfor="${esc(a.id)}"><img src="${esc(x.img)}" alt="${esc(x.alt || '')}" loading="lazy"></button>`).join('')}</div>` : ''}
      <dl class="meta">${a.hire ? `<dt>Hire</dt><dd>Available for hire${a.rate ? '. ' + esc(a.rate) : ''}</dd>` : ''}
      ${a.see ? `<dt>See the work</dt><dd>${esc(a.see)}</dd>` : ''}
      ${artWhere(a.id).length ? `<dt>${esc(T('Where to see it'))}</dt><dd>${artWhere(a.id).map(w => `<button class="linkish" type="button" data-place="${esc(w.place)}">${esc(P[w.place].name)}</button>`).join(', ')}</dd>` : ''}
      ${a.phone ? `<dt>Phone</dt><dd>${telHref(a.phone) ? `<a href="${telHref(a.phone)}">${esc(a.phone)}</a>` : esc(a.phone)}</dd>` : ''}
      ${artSite(a.id) ? `<dt>${esc(T('Website'))}</dt><dd><a href="${esc(artSite(a.id))}">${esc(/^https?:/.test(artSite(a.id)) ? artSite(a.id).replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '') : 'littleappleeaston.com' + artSite(a.id))}</a></dd>` : ''}
      ${mailIn(a.url) ? `<dt>Email</dt><dd><a href="mailto:${esc(mailIn(a.url))}">${esc(mailIn(a.url))}</a></dd>` : a.url ? `<dt>Web</dt><dd><a href="${esc(a.url)}" target="_blank" rel="noopener">${esc(a.url.replace(/^https?:\/\/(www\.)?/, ''))}</a></dd>` : ''}</dl>
      ${BRANDED[a.id] ? `<div class="btns"><button class="tube-btn" type="button" data-polaroid-artist="${esc(a.id)}">Make a Polaroid</button></div>` : ''}
      ${a.source === 'ace' ? `<p class="blurb" style="text-align:center">Listed from the <a href="https://www.eastonart.org/ace-artists" target="_blank" rel="noopener">ACE artist directory</a>. ${esc(a.name)}, is this you? <a href="${esc(claimLink(a, 'creative'))}">Send your photos, links and a few words</a> and we'll fill in your page and verify it.</p>` : !isVerified(a) && !a.example ? `<p class="v-line off" style="text-align:center">${esc(T('Is this you?'))} <a href="${esc(claimLink(a, 'creative'))}">${esc(T('Get verified'))}</a>. ${esc(T('Add your photos, links and a few words. It’s free.'))}</p>` : ''}`);
  }
  /* ---------- good to know: out late, getting home ----------
     Only checked facts: 911, Easton police non-emergency through county dispatch (City of Easton FAQ), the city's
     S. 3rd Street Garage (easton-pa.com/589). */
  function closesAt(p) {
    const yest = rangesFor(p, (NOW.dow + 6) % 7, addDays(NOW.ymd, -1)) || [];
    for (const [, c] of yest) if (c > 1440 && NOW.min < c - 1440) return c - 1440;
    for (const [o, c] of rangesFor(p, NOW.dow, NOW.ymd) || []) if (NOW.min >= o && NOW.min < c) return c;
    return 0;
  }
  function safetySheet() {
    track({ k: 'safety', id: 'open' });
    const open = places.filter(p => p.type !== 'landmark' && p.type !== 'outdoors' && p.hours && openState(p)?.open).sort((a, b) => closesAt(b) - closesAt(a)).slice(0, 5);
    sheet(`<h2 class="title glow-pink">${wear('Good to know')}</h2>
      <p class="safe-lede">${esc(T('Downtown Easton is a friendly place. Here’s what to know if you’re out late or something feels off.'))}</p>
      <div class="safe-911"><a class="safe-call" href="tel:911">${esc(T('Emergency? Call 911'))}</a>
        <p>${esc(T('Not an emergency? Easton police, through county dispatch:'))} <a href="tel:+16107592200">610-759-2200</a></p></div>
      <div class="safe-h">${esc(T('Open right now'))}</div>
      ${open.length ? `<p class="safe-sub">${esc(T('Lit, open and staffed. Good places to wait for a ride instead of the curb.'))}</p><div class="list">${open.map(p => placeRow(p)).join('')}</div>`
        : `<p class="safe-sub">${esc(T('Nothing downtown is open right now. If you’re waiting for a ride, wait somewhere well lit, like Centre Square.'))}</p>`}
      <div class="safe-h">${esc(T('Getting home'))}</div>
      <div class="safe-card"><b>${esc(T('S. 3rd Street Garage'))}</b><span>${esc(T('123 S. Third St., behind City Hall, two blocks south of Centre Square'))}</span>
        <a href="${dirLink('123 S 3rd St, Easton, PA 18042')}" target="_blank" rel="noopener">${esc(T('Directions'))}</a></div>
      <ul class="safe-tips"><li>${esc(T('Leaving late? Walk with a friend and stick to lit streets.'))}</li><li>${esc(T('Waiting for a ride? Wait inside an open spot above.'))}</li><li>${esc(T('Text someone your plan. You can send them your day from My plan.'))}</li></ul>
      <p class="safe-official">${esc(T('Official sources:'))} <a href="https://easton-pa.com/229/Reporting-Crime" target="_blank" rel="noopener">${esc(T('City of Easton police'))}</a> · <a href="https://meganslaw.psp.pa.gov/" target="_blank" rel="noopener">${esc(T('PA State Police Megan’s Law site'))}</a></p>`);
  }
  function planSheet() {
    const mine = planItems(), days = [...new Set(mine.map(it => it.ymd))];
    sheet(`<h2 class="title glow-pink">${wear('My plan')}</h2>${mine.length ? days.map(d => `<div class="day"><span class="rusttag">${esc(dayLabel(d).toUpperCase())}</span></div><div class="list">${mine.filter(it => it.ymd === d).map(planRow).join('')}</div>`).join('')
      : `<p class="empty">${esc(T('Nothing saved yet. Tap any event and “Add to my plan.” Or open any business, pick a day and a time, and add it as a stop. Your plan stays on this phone.'))}</p>`}
      ${mine.length ? `<p class="plan-hint">${esc(T('Add a business: open it, then “Add to my plan.”'))}</p><div class="btns" style="margin-top:12px"><button class="tube-btn" type="button" id="makepostcard" style="width:100%">Make it a postcard</button></div>` : ''}`);
  }
  // your own stop at a business: pick a day (the next four weeks) and a time; we say if they're open then
  const DAY_CHOICES = 28;
  function dayHours(p, ymd) {
    const r = rangesFor(p, dowOf(ymd), ymd);
    if (r === null) return '';
    if (!r.length) return T('Closed that day');
    return T('Open') + ' ' + r.map(([a, b]) => `${fmt(a)}–${fmt(b % 1440)}`).join(', ');
  }
  function defaultStopTime(p, ymd) {
    const r = rangesFor(p, dowOf(ymd), ymd) || [];
    let m = r.length ? r[0][0] : 12 * 60;
    if (ymd === NOW.ymd) { const next = Math.ceil((NOW.min + 15) / 15) * 15; const now = r.find(([a, b]) => next < b); m = now ? Math.max(now[0], next) : Math.max(m, next); }
    m = Math.min(m, 23 * 60 + 45);
    return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  }
  function stopBlock(p, adding) {
    const mineHere = stops.filter(x => x.place === p.id && x.ymd >= NOW.ymd).sort((a, b) => (a.ymd + a.hm).localeCompare(b.ymd + b.hm));
    const have = mineHere.map(x => `<div class="stop-have"><span>${esc(T('On your plan'))}: <b>${esc(dayLabel(x.ymd).replace(/^(Today|Tomorrow) · .*/, (m, w) => T(w)))} · ${fmt(x.hm)}</b></span>
      <button class="stop-x" type="button" data-unstop="${esc(x.id)}">${esc(T('Remove'))}</button></div>`).join('');
    if (!adding) return `<div class="stop-box">${have}<button class="tube-btn stop-add" type="button" data-addstop="${esc(p.id)}">${esc(T(mineHere.length ? 'Add another time' : 'Add to my plan'))}</button></div>`;
    const days = Array.from({ length: DAY_CHOICES }, (_, i) => addDays(NOW.ymd, i));
    return `<div class="stop-box">${have}<form class="stop-form" id="stopform" data-stop-place="${esc(p.id)}">
      <div class="stop-title">${esc(T('Add a stop to your plan'))}</div>
      <label class="stop-field"><span>${esc(T('Day'))}</span><select id="stop-day">${days.map(d => `<option value="${d}">${esc(dayLabel(d))}</option>`).join('')}</select></label>
      <label class="stop-field"><span>${esc(T('Time'))}</span><input id="stop-time" type="time" step="900" value="${defaultStopTime(p, NOW.ymd)}" required></label>
      <p class="stop-hours" id="stop-hours">${esc(dayHours(p, NOW.ymd))}</p>
      <div class="stop-btns"><button class="tube-btn" type="submit">${esc(T('Save the stop'))}</button><button class="stop-x" type="button" data-addstop-cancel="${esc(p.id)}">${esc(T('Cancel'))}</button></div></form></div>`;
  }
  // a Small Bite on My Plan: a stop at that business on a day the special runs, at the time it starts ({ ..., bite: id })
  function biteDaysAhead(b) {
    const p = P[b.place], out = [];
    for (let i = 0; i < DAY_CHOICES && out.length < 8; i++) {
      const ymd = addDays(NOW.ymd, i), dow = dowOf(ymd);
      if (!biteDayOK(b, ymd, dow) || (p && (rangesFor(p, dow, ymd) ?? [1]).length === 0)) continue;
      if (i === 0 && !biteToday(b)) continue; // already over today
      out.push(ymd);
    }
    return out;
  }
  function biteTime(b, ymd) {
    let m = hm(b.from) ?? 12 * 60;
    if (ymd === NOW.ymd && NOW.min > m) m = Math.min(Math.ceil((NOW.min + 15) / 15) * 15, 23 * 60 + 45);
    return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  }
  function bitePlanBlock(b, picking) {
    if (b.example || !P[b.place]) return '';
    const mine = stops.filter(x => x.bite === b.id && x.ymd >= NOW.ymd).sort((x, y) => (x.ymd + x.hm).localeCompare(y.ymd + y.hm));
    const have = mine.map(x => `<div class="stop-have"><span>${esc(T('On your plan'))}: <b>${esc(dayLabel(x.ymd).replace(/^(Today|Tomorrow) · .*/, (m, w) => T(w)))} · ${fmt(x.hm)}</b></span>
      <button class="stop-x" type="button" data-unbite="${esc(x.id)}">${esc(T('Remove'))}</button></div>`).join('');
    const days = biteDaysAhead(b);
    if (!days.length) return `<div class="bc-plan" id="bc-plan">${have}</div>`;
    if (!picking) return `<div class="bc-plan" id="bc-plan">${have}<button class="tube-btn bc-plan-add" type="button" data-biteplan="${esc(b.id)}">${esc(T(mine.length ? 'Add another day' : 'Add to my plan'))}</button></div>`;
    return `<div class="bc-plan" id="bc-plan">${have}<div class="stop-form">
      <label class="stop-field"><span>${esc(T('Day'))}</span><select id="bp-day">${days.map(d => `<option value="${d}">${esc(dayLabel(d))}</option>`).join('')}</select></label>
      <label class="stop-field"><span>${esc(T('Time'))}</span><input id="bp-time" type="time" step="900" value="${biteTime(b, days[0])}"></label>
      <div class="stop-btns"><button class="tube-btn" type="button" data-bitesave="${esc(b.id)}">${esc(T('Save it'))}</button><button class="stop-x" type="button" data-biteplan-cancel="${esc(b.id)}">${esc(T('Cancel'))}</button></div></div></div>`;
  }
  const redrawBitePlan = (b, picking) => { const el = $('#bc-plan'); if (el) el.outerHTML = bitePlanBlock(b, picking); };
  // a little warning if they're closed at the time you picked
  function stopHint() {
    const f = $('#stopform'); if (!f) return;
    const p = P[f.dataset.stopPlace], ymd = $('#stop-day').value, hm = $('#stop-time').value, el = $('#stop-hours');
    let txt = dayHours(p, ymd);
    const r = rangesFor(p, dowOf(ymd), ymd);
    if (r && hm) { const m = toMin(hm); if (!r.some(([a, b]) => m >= a && m < b)) txt += (txt ? ' · ' : '') + T('they may be closed then'); }
    el.textContent = txt;
  }
  document.addEventListener('change', e => {
    if (e.target.id === 'stop-day') { const f = $('#stopform'); $('#stop-time').value = defaultStopTime(P[f.dataset.stopPlace], e.target.value); stopHint(); }
    if (e.target.id === 'stop-time') stopHint();
    if (e.target.id === 'bp-day') { const b = bites.find(x => x.id === ($('[data-bitesave]') || {}).dataset?.bitesave); if (b) $('#bp-time').value = biteTime(b, e.target.value); }
  });
  document.addEventListener('submit', e => {
    if (e.target.id !== 'stopform') return;
    e.preventDefault();
    const id = e.target.dataset.stopPlace, ymd = $('#stop-day').value, hm = $('#stop-time').value;
    if (!P[id] || !ymd || !hm) return;
    stops.push({ id: 's' + Date.now().toString(36), place: id, ymd, hm }); persistStops();
    track({ k: 'stop', id });
    placeSheet(id); if (S.tab !== 'map') render(true); else renderTabs();
  });

  /* ---------- welcome ----------
     The opening: the Delaware runs south, the Lehigh flows into it, and the sign at the confluence flickers on.
     First visit: the whole thing, then "Come on in". Later visits: just the sign catching, about a second, then the app.
     A tap skips it. With reduced motion the first visit shows the finished screen and later visits skip it. */
  const RIV_DEL = 'M150 -900 C 160 -620, 90 -430, 112 -303 C 146 -199, 60 -134, 34 -82 S 0 -30, 0 0 S 23 113, 83 191 S 146 334, 122 451 S 70 700, 110 900';
  const RIV_LEH = 'M-700 -200 C -500 -170, -330 -110, -221 -92 C -151 -82, -114 -30, -68 -12 S -21 -4, 0 0';
  const calm = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function welcome(mode = 'full') {
    const el = document.createElement('section');
    el.className = 'welcome ' + mode; el.id = 'welcome'; el.setAttribute('aria-label', 'Welcome to Little Apple Easton');
    el.innerHTML = `
      <div class="wel-rivers" aria-hidden="true"><svg viewBox="-700 -900 1400 1800" width="1400" height="1800">
        <path class="bank del" d="${RIV_DEL}"/><path class="bank leh" d="${RIV_LEH}"/>
        <path class="water del" pathLength="1" d="${RIV_DEL}"/><path class="water leh" pathLength="1" d="${RIV_LEH}"/>
        <path class="shine del" d="${RIV_DEL}"/><path class="shine leh" d="${RIV_LEH}"/>
        <text class="t-del" x="126" y="-262" transform="rotate(70 126 -262)">Delaware</text>
        <text class="t-leh" x="-188" y="-124" transform="rotate(8 -188 -124)">Lehigh</text>
      </svg></div>
      <div class="wel-lang" data-lang-slot></div>
      <div class="wel-main">
        <img class="wel-logo" src="/img/logo.png" alt="Little Apple Easton" width="1200" height="422">
        <div class="motto">All the good stuff… in one bite.</div>
        <div class="wel-where">Downtown Easton, PA</div>
        <button class="tube-btn" type="button" id="comein" ${mode === 'quick' ? 'tabindex="-1"' : ''}>Come on in</button>
      </div>
      <div class="foot">EVENTS · PLACES · CREATIVES · ARTISTS · YOU</div>`;
    document.querySelector('.app').appendChild(el);
    const ls = el.querySelector('[data-lang-slot]');
    if (ls && window.I18N) { ls.removeAttribute('data-lang-slot'); ls.appendChild(I18N.toggleButton()); }
    // the rivers meet wherever the sign lands
    const place = () => {
      const logo = el.querySelector('.wel-logo'); if (!logo || !el.isConnected) return;
      const r = el.getBoundingClientRect(), l = logo.getBoundingClientRect();
      el.style.setProperty('--cx', (l.left + l.width / 2 - r.left) + 'px');
      el.style.setProperty('--cy', (l.top + l.height / 2 - r.top + el.scrollTop) + 'px');
    };
    place(); el.querySelector('.wel-logo').addEventListener('load', place, { once: true });
    new Image().src = '/img/logo-bite.png';
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(place);
    window.addEventListener('resize', place);
    if (mode === 'quick') {
      const t = setTimeout(leaveWelcome, 1100);
      el.addEventListener('click', () => { clearTimeout(t); leaveWelcome(); });
    } else {
      el.addEventListener('click', e => { if (!e.target.closest('#comein')) el.classList.add('skip'); });
      $('#comein').focus({ preventScroll: true });
    }
  }
  function leaveWelcome() {
    const el = $('#welcome'); if (!el || el.classList.contains('closing') || el.dataset.bitten) return;
    if (calm()) return el.remove();
    // "in one bite": a bite comes out of the sign (Aerin's bitten-sign art), then the welcome fades away
    const logo = el.querySelector('.wel-logo');
    el.dataset.bitten = '1';
    if (logo) logo.src = '/img/logo-bite.png';
    setTimeout(() => {
      el.classList.add('closing');
      el.addEventListener('animationend', e => { if (e.target === el) el.remove(); });
      setTimeout(() => el.remove(), 900);
    }, logo ? 1000 : 0);
  }
  function closeWelcome() {
    try { localStorage.setItem('confluence-welcomed', '1'); } catch (e) {}
    leaveWelcome();
    if (location.hash === '#welcome') history.replaceState(null, '', '#today');
  }


  /* ---------- the tour: a slow walk around the app for newcomers ----------
     A dimmed screen with a spotlight on one thing at a time and a paper card that says what it is. No flashing:
     the spotlight glides between stops (or jumps, with reduced motion). Offered once after the first welcome,
     and anyone can take it again from the foot of Today or at #tour. */
  const TOUR_KEY = 'littleapple-tour';
  const TOUR = [
    { title: 'Welcome to Little Apple', text: "Here's a quick look around. It takes about 30 seconds." },
    { el: '#screen .board', title: "What's on", text: "Today's events at a glance. Tap one for the time, the place and directions." },
    { el: '#screen .radio-btn', title: 'Turn on the radio', text: 'WJRH 104.9, live from Lafayette College. It keeps playing while you look around.' },
    { el: '#screen .tb:has(.to-head)', title: "This week's takeovers", text: 'Local businesses in the spotlight this week. Tap a card to see who they are.' },
    { el: '#screen .bites', title: 'Small Bites', text: 'Happy hours and daily specials around town. The ones on right now come first.' },
    { el: '#screen .keepsakes', title: 'Send Easton home', text: 'Make a postcard of your plans or a Polaroid of your day, and share it.' },
    { el: '#tabs', title: 'Find your way', text: 'Events has the whole calendar. Map shows what is near you. Town lists shops, food and services. Day/Night has ready-made plans.' },
    { el: '#planbtn', title: 'My Plan', text: 'Save events with the + and they wait for you here.' },
    { el: '.appbar [data-lang-slot]', title: 'En español', text: 'Tap ES to read the app in Spanish.' },
    { title: "That's the tour", text: 'Go find the good stuff.', last: true },
  ];
  let tourAt = 0, tourSteps = [];
  const tq = sel => { try { return document.querySelector(sel); } catch (e) { return null; } };   // :has() is new; older browsers just skip that stop
  function tourSeen(v) { try { if (v) localStorage.setItem(TOUR_KEY, v); return localStorage.getItem(TOUR_KEY); } catch (e) { return 'x'; } }
  // after the first welcome: a small card asking if they'd like the tour
  function startTour() {
    $('#touroffer') && $('#touroffer').remove();
    if (S.tab !== 'today') { go('today'); return setTimeout(startTour, 450); }
    tourSteps = TOUR.filter(st => !st.el || tq(st.el));
    tourAt = 0;
    let el = $('#tour');
    if (!el) {
      el = document.createElement('div'); el.id = 'tour'; el.className = 'tour' + (calm() ? ' calm' : '');
      el.innerHTML = `<div class="tour-spot" aria-hidden="true"></div><div class="tour-card enamel" role="dialog" aria-modal="true" aria-labelledby="tour-title" tabindex="-1">
        <img class="tour-bot" src="/img/artists/chalkborg/lantern-bot.png" alt="" aria-hidden="true" width="380" height="348">
        <div class="tour-count" id="tour-count"></div><h2 class="tour-title" id="tour-title"></h2><p class="tour-text" id="tour-text" aria-live="polite"></p>
        <div class="tour-btns"><button class="tour-skip" type="button" id="tour-skip">${esc(T('Skip'))}</button><span class="tour-dots" id="tour-dots" aria-hidden="true"></span>
        <button class="tour-back" type="button" id="tour-back">${esc(T('Back'))}</button><button class="tube-btn" type="button" id="tour-next"></button></div></div>`;
      document.body.appendChild(el);
      el.querySelector('#tour-skip').onclick = () => endTour();
      el.querySelector('#tour-back').onclick = () => tourGo(tourAt - 1);
      el.querySelector('#tour-next').onclick = () => tourAt >= tourSteps.length - 1 ? endTour() : tourGo(tourAt + 1);
      el.addEventListener('click', e => { if (e.target === el || e.target.classList.contains('tour-spot')) e.stopPropagation(); });
      window.addEventListener('resize', tourPlace);
      document.addEventListener('scroll', tourPlace, { capture: true, passive: true });
    }
    tourGo(0);
  }
  function tourGo(i) {
    if (i < 0 || i >= tourSteps.length) return;
    tourAt = i; const st = tourSteps[i], el = $('#tour');
    el.querySelector('#tour-title').textContent = T(st.title);
    el.querySelector('#tour-text').textContent = T(st.text);
    el.querySelector('#tour-count').textContent = `${i + 1} / ${tourSteps.length}`;
    el.querySelector('#tour-dots').innerHTML = tourSteps.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('');
    el.querySelector('#tour-back').hidden = i === 0;
    el.querySelector('#tour-skip').hidden = !!st.last;
    el.querySelector('#tour-next').textContent = T(st.last ? "Let's go" : i === 0 ? 'Start' : 'Next');
    const t = st.el && tq(st.el);
    if (t && $('#screen').contains(t)) t.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' });
    tourPlace(); setTimeout(tourPlace, 420); setTimeout(tourPlace, 900);
    el.querySelector('#tour-next').focus({ preventScroll: true });
  }
  function tourPlace() {
    const el = $('#tour'); if (!el) return;
    const st = tourSteps[tourAt], spot = el.querySelector('.tour-spot'), card = el.querySelector('.tour-card');
    const t = st && st.el && tq(st.el);
    const W = innerWidth, H = innerHeight, pad = 8;
    if (!t) { spot.style.cssText = `left:${W / 2}px;top:${H / 2}px;width:0;height:0`; el.classList.add('center'); card.style.cssText = ''; return; }
    el.classList.remove('center');
    const r = t.getBoundingClientRect();
    const x = Math.max(4, r.left - pad), y = Math.max(4, r.top - pad), w = Math.min(W - 8, r.right + pad) - x, h = Math.min(H - 8, r.bottom + pad) - y;
    spot.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
    // the card goes below the spotlight if there's room, otherwise above, otherwise over the bottom of the screen
    const ch = card.offsetHeight, cw = Math.min(W - 32, 420), gap = 14;
    let top = y + h + gap;
    if (top + ch > H - 12) top = y - gap - ch;
    if (top < 12) top = H - ch - 16;
    const left = Math.min(Math.max(16, x + w / 2 - cw / 2), W - cw - 16);
    card.style.cssText = `left:${left}px;top:${top}px;width:${cw}px`;
  }
  function endTour() {
    tourSeen('done');
    const el = $('#tour'); if (!el) return;
    window.removeEventListener('resize', tourPlace); document.removeEventListener('scroll', tourPlace, { capture: true });
    el.remove(); $('#screen').scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' });
  }

  /* ---------- lighter pages: photos businesses upload come full size, so they go through Netlify's image
     resizer (smaller, and WebP where the phone takes it), and pictures load as they scroll into view ---------- */
  const EAGER = /class="(?:hero-logo|wel-logo|hs-mega|tour-bot)[ "]/;
  const slim = html => String(html)
    .replace(/src="(\/api\/photo\/[^"]+)"/g, (m, u) => `src="/.netlify/images?url=${encodeURIComponent(u.replace(/&amp;/g, '&'))}&amp;w=800"`)
    .replace(/<img (?![^>]*\bloading=)([^>]*)>/g, (m, a) => EAGER.test(m) ? m : `<img loading="lazy" decoding="async" ${a}>`);
  /* ---------- render & routing ---------- */
  function renderTabs() {
    // during a season with a gift guide, its tab sits after Events, with a little bow
    // an event tab (New Year's Eve, Restaurant Week) takes that spot while it's up
    const keys = Object.keys(TABS), camp = campTab() || (S.tab === 'offers' ? campOf(S.camp) : null), gifts = !camp && (giftsTabShown() || (S.tab === 'gifts' && giftsOn()));
    if (camp) keys.splice(2, 0, 'offers'); else if (gifts) keys.splice(2, 0, 'gifts');
    $('#tabs').classList.toggle('six', !!(camp || gifts));
    const label = k => k === 'gifts' ? `<img src="/img/winter/bow.png" alt="" aria-hidden="true">${esc(T(giftsTab()).toUpperCase())}` : k === 'offers' ? `<span class="tab-camp-t">${esc(T(camp.tab).toUpperCase())}</span>` : TABS[k].toUpperCase();
    $('#tabs').innerHTML = keys.map(k => `<button class="tab${k === 'gifts' ? ' tab-gifts' : ''}${k === 'offers' ? ' tab-camp' : ''}" type="button" data-tab="${k}"${k === 'offers' ? ` data-camp="${esc(camp.id)}"` : ''} ${S.tab === k && (k !== 'offers' || S.camp === camp.id) ? 'aria-current="page"' : ''}>${label(k)}</button>`).join('');
    const n = planItems().length;
    $('#plancount').textContent = n;
    $('#planbtn').classList.toggle('lit', n > 0);
  }
  function render(keepScroll, fitMap) {
    const scr = $('#screen'), isMap = S.tab === 'map';
    if (S.tab !== trackedTab) { trackedTab = S.tab; track({ p: S.tab }); }
    document.documentElement.dataset.tab = S.tab; // the Gifts screen hangs plaid on the wall
    scr.hidden = isMap; $('#mapview').hidden = !isMap;
    if (isMap) { renderMap(fitMap); if (map) setTimeout(() => map.invalidateSize(), 0); }
    else {
      const top = scr.scrollTop;
      scr.innerHTML = slim({ today, events: eventsScreen, gifts: giftsScreen, offers: offersScreen, onesheet: oneSheet, directory, guides: guidesScreen, games: gamesScreen }[S.tab]());
      if (S.tab === 'games') xwDraw();
      scr.scrollTop = keepScroll ? top : 0;
    }
    renderTabs();
    setWatch();
    placeEggs();
    if (S.tab === 'today') { balanceCols(); $('#screen').querySelectorAll('.today-cols[data-balance] img').forEach(i => { if (!i.complete) i.addEventListener('load', balanceCols, { once: true }); }); if (document.fonts) document.fonts.ready.then(balanceCols); }
  }
  function go(tab, opts = {}, fitMap) {
    Object.assign(S, opts); S.tab = tab; closeSheet(); render(false, fitMap);
    const h = tab === 'directory' && S.seg !== 'businesses' ? 'directory-' + S.seg : tab === 'offers' && campOf(S.camp) ? campOf(S.camp).hash : tab;
    if (location.hash.slice(1) !== h && !(S.pick && tab === 'map')) history.replaceState(null, '', '#' + h);
  }
  function fromHash() {
    const h = location.hash.slice(1);
    if (h === 'welcome') { if (!$('#welcome')) welcome('full'); return; }
    if (h === 'comments') { history.replaceState(null, '', '#today'); go('today'); return setTimeout(commentBox, 300); }
    if (h === 'tour') { history.replaceState(null, '', '#today'); go('today'); return setTimeout(startTour, 450); }
    if (h === 'spot') { history.replaceState(null, '', '#today'); go('today'); const tryIt = n => spotToday() ? spotSheet() : n < 30 && setTimeout(() => tryIt(n + 1), 300); return setTimeout(() => tryIt(0), 300); }
    if (h === 'safety') { history.replaceState(null, '', '#' + S.tab); return safetySheet(); }
    // a place's own page on the web (/places/<id>/) links here: open that place's card over Today
    if (h.startsWith('place-')) { const id = MOVED[h.slice(6)] || h.slice(6); history.replaceState(null, '', '#today'); go('today'); if (P[id]) setTimeout(() => placeSheet(id), 300); return; }
    // an artist's own website (/patricia-porter/) links here: open their card over Today
    if (h.startsWith('artist-')) { const id = h.slice(7); history.replaceState(null, '', '#today'); go('today'); if (artists.some(a => a.id === id)) setTimeout(() => artistSheet(id), 300); return; }
    if (h === 'onesheet') return go('onesheet');
    if (h === 'pick') return go('map', { pick: true, route: null, sel: null });
    if (h === 'directory-creatives') return go('directory', { seg: 'creatives', q: '' });
    if (h === 'directory-artists') return go('directory', { seg: 'creatives', q: '' });
    if (h === 'directory-services' || h === 'services') return go('directory', { seg: 'services', q: '', dirCat: 'all' });
    if (h === 'directory') return go('directory', { seg: 'businesses' });
    if (h === 'guides') return go('guides', { guide: null });
    if (h === 'gifts') return go(giftsOn() ? 'gifts' : 'today');
    { const c = CAMPS.find(x => x.hash === h); if (c) return go('offers', { camp: c.id }); }
    if (TABS[h]) return go(h);
  }

  /* ---------- interactions ---------- */
  document.addEventListener('click', e => {
    const lk = e.target.closest('[data-like]'); if (lk) { toggleLike(lk.dataset.like); return; }
    const eg = e.target.closest('[data-egg]'); if (eg) { foundEgg(eg.dataset.egg); return; }
    const sq = e.target.closest('[data-sq]'); if (sq) { const v = sq.dataset.sq; if (v === 'reset') sqSave([]); S.sq = v !== 'back'; if (S.tab !== 'games') go('games'); else render(); return; }
    const sqc = e.target.closest('[data-sqcheck]'); if (sqc) { sqCheck(sqc.dataset.sqcheck); return; }
    const sqh = e.target.closest('[data-sqhonor]'); if (sqh) { sqCheck(sqh.dataset.sqhonor, true); return; }
    const spEl = e.target.closest('[data-sp]');
    if (spEl) track({ k: 'sponsor', id: spEl.dataset.sp });
    const toEl = e.target.closest('[data-to]'); if (toEl) track({ k: 'to', id: toEl.dataset.to }); // a tap on a takeover spot itself, for that business's report
    const cl = e.target.closest('[data-call]'); if (cl) track({ k: 'call', id: cl.dataset.call });
    const ca = e.target.closest('[data-cal]'); if (ca) track({ k: 'cal', id: ca.dataset.cal });
    const pk = e.target.closest('[data-pk]'); if (pk) track({ k: pk.dataset.pk, id: pk.dataset.pl }); // a business's own website/Instagram or directions, for its report
    const out = e.target.closest('a[target="_blank"]:not([data-cal])');
    if (out) { try { track({ k: 'out', id: new URL(out.href).hostname.replace(/^www\./, '') }); } catch (err) {} }
    if (e.target.closest('#artview')) { const go = e.target.closest('[data-art]'); if (go) artView(go.dataset.artfor, +go.dataset.art); else if (e.target.closest('[data-avclose]') || !e.target.closest('img')) closeArt(); return; }
    const art = e.target.closest('[data-art]'); if (art) { track({ k: 'artist', id: art.dataset.artfor }); return artView(art.dataset.artfor, +art.dataset.art); }
    const t = e.target.closest('button, a, #scrim');
    if (!t) return;
    if (t.id === 'scrim') { if (e.target.id === 'scrim') closeSheet(); return; }
    if (t.id === 'comein') return closeWelcome();
    const href = t.tagName === 'A' ? t.getAttribute('href') : null;
    if (href && href.startsWith('#')) { e.preventDefault(); location.hash === href ? fromHash() : (location.hash = href); return; }
    // "Save it": on a phone that can share files (iPhone, iPad, Android), open the share sheet with just the picture,
    // so "Save Image" puts it in Photos. A download link there only drops it in Files → Downloads, where nobody looks.
    if (t.id === 'pc-save' && postcard && navigator.canShare && navigator.canShare({ files: [postcard.file] })) { e.preventDefault(); navigator.share({ files: [postcard.file] }).catch(() => {}); return; }
    if (t.tagName === 'A') return;
    const d = t.dataset;
    if (d.tab) { if (d.tab === 'guides') S.guide = null; if (d.tab === 'map') S.sel = null; go(d.tab, d.camp ? { camp: d.camp } : {}); return; }
    if (d.ev) return evSheet(d.ev);
    if (d.addstop) { placeSheet(d.addstop, true); const f = $('#stop-day'); f && f.focus(); return; }
    if (d.addstopCancel) return placeSheet(d.addstopCancel);
    if (d.unstop) { const x = stops.find(y => y.id === d.unstop); stops = stops.filter(y => y.id !== d.unstop); persistStops();
      if (x && t.closest('.sheet') && $('#stopform, .stop-box')) placeSheet(x.place); if (S.tab !== 'map') render(true); else renderTabs(); return; }
    if (d.place) return placeSheet(d.place);
    if (d.artist) return artistSheet(d.artist);
    if (d.guide) { track({ k: 'guide', id: d.guide }); return go('guides', { guide: d.guide }); }
    if (d.route) return go('map', { route: d.route, sel: null, pick: false }, true);
    if (d.showmap) return go('map', { route: null, sel: d.showmap, mapCat: 'all', pick: false }, true);
    if (d.offerplan) { const id = d.offerplan, on = !planOffers.has(id); on ? planOffers.add(id) : planOffers.delete(id); persistOffers();
      t.classList.toggle('off', !on); t.textContent = T(on ? 'Take off my plan' : 'Add to my plan'); renderTabs(); return; }
    if (d.save) { saved.has(d.save) ? saved.delete(d.save) : saved.add(d.save); persist(); evSheet(d.save); if (S.tab !== 'map') render(true); else renderTabs(); return; }
    if (d.evcat) { S.evCat = d.evcat; S.laterAll = false; return render(true); }
    if (d.laterall) { S.laterAll = !S.laterAll; return render(true); }
    if (d.seg) { S.seg = d.seg; S.q = ''; S.dirCat = 'all'; return go('directory'); }
    if (d.dircat) { S.dirAuto = false; S.dirCat = d.dircat; if (d.dircat === 'near' && !ME.at) locate(() => { if (S.tab === 'directory') render(true); }); return render(true); }
    if (d.mapcat) { S.mapCat = d.mapcat; S.sel = null; return renderMap(); }
    if (d.bridgewalk) { track({ k: 'area', id: 'pburg-walk' }); return go('map', { route: null, sel: null, area: 'pburg', mapCat: 'all', pick: false, fitArea: true }); }
    if (d.maparea) { S.area = d.maparea; S.sel = null; S.fitArea = true; track({ k: 'area', id: d.maparea }); return renderMap(); }
    if (d.area) { S.dirAuto = false; S.area = d.area; track({ k: 'area', id: d.area }); return render(true); }
    if (t.id === 'clearroute') { S.route = null; return renderMap(); }
    if (t.id === 'closecard') { S.sel = null; return renderMap(); }
    if (t.id === 'backguides') { S.guide = null; return render(); }
    if (t.id === 'planbtn') return planSheet();
    if (d.xwopen) return xwOpen(d.xwopen);
    if (d.xwlist) { S.xw = null; return render(); }
    if (d.xc) { const [r, c] = d.xc.split(',').map(Number); if (r === XW.r && c === XW.c) XW.dir = XW.dir === 'A' ? 'D' : 'A'; else { XW.r = r; XW.c = c; } xwDraw(); const i = $('#xw-in'); i && i.focus({ preventScroll: true }); return; }
    if (d.xclue) { const w = XW.p.words.find(x => x.dir + x.n === d.xclue); if (w) { XW.dir = w.dir; const cells = xwCells(w); [XW.r, XW.c] = cells.find(([r, c]) => !XW.fill[r + ',' + c]) || cells[0]; xwDraw(); const i = $('#xw-in'); i && i.focus({ preventScroll: true }); $('#xw-clue').scrollIntoView({ block: 'start', behavior: 'smooth' }); } return; }
    if (t.id === 'xwprev' || t.id === 'xwnext') { xwJump(t.id === 'xwnext' ? 1 : -1); xwDraw(); const i = $('#xw-in'); i && i.focus({ preventScroll: true }); return; }
    if (t.id === 'xwcheck') return xwCheck();
    if (t.id === 'xwreveal') return xwReveal();
    if (t.id === 'xwreset') return xwReset();
    if (t.id === 'xwshare') return xwShare();
    if (t.id === 'spotbtn') { track({ k: 'spot', id: 'open' }); return spotSheet(); }
    if (d.spotguess) return spotGuess(d.spotguess);
    if (t.id === 'spotshare') return spotShare();
    if (t.id === 'radiobtn') return toggleRadio();
    if (d.biteplan) { const b = bites.find(x => x.id === d.biteplan); if (b) redrawBitePlan(b, true); return; }
    if (d.biteplanCancel) { const b = bites.find(x => x.id === d.biteplanCancel); if (b) redrawBitePlan(b); return; }
    if (d.bitesave) {
      const b = bites.find(x => x.id === d.bitesave), ymd = $('#bp-day') && $('#bp-day').value, at = $('#bp-time') && $('#bp-time').value;
      if (!b || !ymd || !at) return;
      stops.push({ id: 's' + Date.now().toString(36), place: b.place, ymd, hm: at, bite: b.id }); persistStops();
      track({ k: 'stop', id: b.place }); redrawBitePlan(b); renderTabs(); return;
    }
    if (d.unbite) { const x = stops.find(y => y.id === d.unbite); stops = stops.filter(y => y.id !== d.unbite); persistStops(); const b = x && bites.find(y => y.id === x.bite); if (b) redrawBitePlan(b); renderTabs(); return; }
    if (d.bite) return biteCoupon(d.bite);
    if (d.bitesAll) { S.bitesAll = !S.bitesAll; const y = scrollY; render(); scrollTo(0, y); return; }
    if (t.id === 'biteclose') return closeBite();
    if (d.honor) return honorSheet(d.honor);
    if (d.cbox) return commentBox(honorOf(d.cbox) ? d.cbox : '');
    if (d.ks === 'postcard') return keepsakePostcard();
    if (d.ks === 'polaroid') return keepsakePolaroid();
    if (d.note) return noteForm(P[d.note] ? d.note : '');
    if (d.hrs) return hoursForm(d.hrs);
    if (d.os) { S.osWhich = d.os; track({ k: 'card', id: 'onesheet-' + d.os }); return render(true); }
    if (t.id === 'os-print') { track({ k: 'card', id: 'onesheet-print' }); return window.print(); }
    if (t.id === 'os-share') {
      const url = location.origin + '/#onesheet', title = T('The One Sheet') + ' · Little Apple Easton';
      track({ k: 'card', id: 'onesheet-share' });
      if (navigator.share) return navigator.share({ title, text: T('Everything on in Easton, on one page.'), url }).catch(() => {});
      return navigator.clipboard && navigator.clipboard.writeText(url).then(() => { t.textContent = T('Link copied'); setTimeout(() => { t.textContent = T('Share it'); }, 1800); });
    }
    if (d.board) return boardSheet();
    if (d.bfdot) { const st = t.closest('.bizfeature-wide').querySelector('.bf-posts'), post = st.querySelectorAll('.bf-post')[+d.bfdot]; if (post) st.scrollTo({ left: post.offsetLeft - st.offsetLeft, behavior: 'smooth' }); return; }
    if (t.id === 'makepostcard') return postcardSheet(planPostcardSpec());
    if (d.postcard) return postcardSheet(guidePostcardSpec(d.postcard));
    if (t.id === 'sheetclose' || t.id === 'pc-done') return closeSheet();
    if (t.id === 'a2hs-close') return closeHomeScreenTip(false);
    if (t.id === 'a2hs-install' && installPrompt) { installPrompt.prompt(); installPrompt.userChoice.then(c => closeHomeScreenTip(c && c.outcome === 'accepted')).catch(() => closeHomeScreenTip(false)); installPrompt = null; return; }
    if (t.id === 'pc-send') return sendPostcard();
    if (d.polaroidEv) return pickPhoto(eventPolaroidSpec(d.polaroidEv));
    if (d.polaroidOffer) { const o = OFFERS.find(x => x.id === d.polaroidOffer), p = o && P[o.place]; if (p) return pickPhoto({ id: o.id, place: p.id, title: o.title, where: p.name, brand: frameFor(p) });
      const f = o && nyeOfferFrame(o.id); if (f) return pickPhoto({ id: o.id, place: '', title: o.title, where: o.name || '', brand: { ...f, id: o.id, more: [] } }); }
    if (d.polaroidPlace) return pickPhoto(placePolaroidSpec(d.polaroidPlace));
    if (d.fmLa) return pickPhoto({ ...FM_LA, title: T(FM_LA.title) });
    if (d.fmPlace) return pickPhoto(placePolaroidSpec(d.fmPlace));
    if (d.fmArtist) return pickPhoto(artistPolaroidSpec(d.fmArtist));
    if (d.polaroidArtist) return pickPhoto(artistPolaroidSpec(d.polaroidArtist));
    if (t.id === 'pc-again' && polaroidFor) return pickPhoto(polaroidFor);
    if (t.id === 'pc-frame' && polaroidFor && polaroidPhoto) { if (polaroidFor.brand) polaroidFor.k = (polaroidFor.k || 0) + 1; else frameIndex++; return polaroidSheet(polaroidFor, polaroidPhoto, true); }
  });
  // the crossword on a computer: arrow keys move, Enter or Tab goes to the next clue
  document.addEventListener('keydown', e => {
    if (!XW || e.target.id !== 'xw-in') return;
    const mv = { ArrowRight: [0, 1, 'A'], ArrowLeft: [0, -1, 'A'], ArrowDown: [1, 0, 'D'], ArrowUp: [-1, 0, 'D'] }[e.key];
    if (mv) { e.preventDefault(); if (XW.dir !== mv[2]) XW.dir = mv[2]; else { let r = XW.r + mv[0], c = XW.c + mv[1]; while (r >= 0 && c >= 0 && r < XW.p.h && c < XW.p.w && !XW.ans[r + ',' + c]) { r += mv[0]; c += mv[1]; } if (XW.ans[r + ',' + c]) { XW.r = r; XW.c = c; } } return xwDraw(); }
    if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); xwJump(e.shiftKey ? -1 : 1); return xwDraw(); }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { if ($('#tour')) endTour(); else if ($('#biteroot')) closeBite(); else if ($('#cbroot')) closeCommentBox(); else if ($('#welcome')) closeWelcome(); else closeSheet(); } });
  document.addEventListener('input', e => {
    if (e.target.id === 'xw-in') {
      const i = e.target, del = (e.inputType || '').startsWith('delete') || i.value === '';
      const ch = (e.data || i.value).replace(/[^a-z]/gi, '').slice(-1).toUpperCase();
      i.value = ' '; i.setSelectionRange(1, 1);
      if (del) return xwBack(); if (ch) xwType(ch); return;
    }
    if (e.target.id === 'spot-q') { const o = $('#spot-opts'); if (o) o.innerHTML = spotOpts(e.target.value, spotState()); return; }
    if (e.target.id !== 'dirsearch') return;
    S.q = e.target.value; const pos = e.target.selectionStart; render(true);
    const i = $('#dirsearch'); i.focus(); i.setSelectionRange(pos, pos);
  });
  window.addEventListener('hashchange', fromHash);

  /* ---------- load ---------- */
  applyPhase();
  loadWeather();
  loadRivers();
  setInterval(loadRivers, 15 * 60000);
  setInterval(() => { applyPhase(); if (S.tab === 'today') refreshSky(); }, 60000);
  setInterval(loadWeather, 30 * 60000);
  let welcomed = false;
  try { welcomed = localStorage.getItem('confluence-welcomed') === '1'; } catch (e) {}
  let opened = false;
  try { opened = sessionStorage.getItem('confluence-opened') === '1'; sessionStorage.setItem('confluence-opened', '1'); } catch (e) {}
  if (!welcomed && !location.hash) welcome('full');
  else if (welcomed && !opened && !calm() && (!location.hash || location.hash === '#today')) welcome('quick');

  const getJSON = f => fetch('/data/' + f, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(f); return r.json(); });
  // downtown events from the Shop Downtown Easton calendar, read by netlify/functions/downtown-events.mjs
  const SOURCE_PAGES = { discoverlehighvalley: 'https://www.discoverlehighvalley.com/cities-towns/easton/events/', cityofeaston: 'https://www.easton-pa.com/calendar.aspx?view=month&CID=0', shopdowntowneaston: 'https://www.shopdowntowneaston.com/calendar/', eastonpublicmarket: 'https://eastonpublicmarket.com/calendar/', eastonfarmersmarket: 'https://eastonfarmersmarket.com/events/' };
  // listings published through /admin/ (netlify/functions/listings.mjs); they update or add to the ones in site/data
  const getPublished = () => fetch('/api/listings').then(r => r.ok ? r.json() : null).catch(() => null);
  // an artist who signs up again (or an ACE artist filling in their page) replaces the page with the same name, keeping its id and ACE tag
  const nameKey = n => String(n || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const mergeArtists = (base, extra) => { const out = base.slice(); (extra || []).forEach(x => { if (!x || !x.id) return; const i = out.findIndex(a => a.id === x.id || (nameKey(a.name) && nameKey(a.name) === nameKey(x.name))); if (i < 0) out.push(x); else out[i] = x.whole ? { ...x, id: out[i].id } : { ...out[i], ...x, id: out[i].id }; }); return out; };
  const mergeById = (base, extra) => { const out = base.slice(), at = Object.fromEntries(out.map((x, i) => [x.id, i])); (extra || []).forEach(x => { if (x && x.id in at) out[at[x.id]] = x.whole ? x : { ...out[at[x.id]], ...x }; else if (x && x.id) out.push(x); }); return out; };
  // edits made in /admin/'s editor carry whole: true (they replace the built-in copy), and hidden: true takes something out of the app
  const shown = x => x && !x.hidden;
  const getFeed = () => fetch('/api/downtown-events').then(r => r.ok ? r.json() : null).catch(() => null);
  // Find the listing for a feed event: the calendar's own venue, its venue name or street address, or the venue in the
  // title ("A Christmas Carol at the State Theatre" -> the State Theatre, titled "A Christmas Carol").
  let FEED_RULES = [];
  function feedEvent(e) {
    // fixes.json feedRules: corrections for repeating calendar events, matched on the title (a regex), laid on top
    const rule = FEED_RULES.find(r => { try { return new RegExp(r.title, 'i').test(e.title); } catch (x) { return false; } });
    if (rule) e = { ...e, ...rule.set };
    const norm = x => String(x || '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim().replace(/^the /, '');
    const byName = text => { const v = norm(text).split(' '); return places.find(p => {
      const w = norm(p.name).split(' '), n = Math.min(3, w.length);
      return w.length >= 2 && v.length >= Math.min(2, n) && w.slice(0, n).every((x, j) => v[j] === x); }); };
    const byAddr = text => { const m = norm(text).match(/^(\d+) (\w+)/); return m && places.find(p => norm(p.addr).startsWith(m[1] + ' ' + m[2])); };
    const name = e.sourceName || 'Shop Downtown Easton';
    const out = { ...e, sourceName: name, desc: e.civic ? "A public meeting from the City of Easton's calendar, open to everyone. The agenda, and the live stream for City Council, are on the city's page." : `From the ${name} calendar. Details${e.price ? ', tickets' : ''} and anything else you need are on their page.` };
    if (rule && rule.set.desc) out.desc = rule.set.desc;
    let hit = (e.place && P[e.place]) || (e.where && (byName(e.where) || byAddr(e.where))) || (e.addr && byAddr(e.addr)) || null;
    const parts = e.title.split(/\s+at\s+/i);
    for (let i = parts.length - 1; i > 0; i--) {
      const venue = norm(parts.slice(i).join(' at ')).split(' ');
      const t = byName(parts.slice(i).join(' at '));
      if (t && (!hit || t === hit)) {
        hit = t;
        if (venue.length <= norm(t.name).split(' ').length) out.title = parts.slice(0, i).join(' at ').trim();
        break;
      }
    }
    if (hit) out.place = hit.id; else delete out.place;
    // an event put on by someone with their own listing ("Easton Sound Market" at The Sakade): their words, and a link to them
    const host = !e.civic && places.find(p => p.blurb && norm(p.name) === norm(out.title));
    if (host && host.id !== out.place) { out.host = host.id; out.desc = host.blurb; }
    return out;
  }
  getJSON('crosswords.json').then(d => { XWS = (d && d.puzzles) || []; if (S.tab === 'games') render(true); }).catch(() => { XWS = []; });
  getJSON('spots.json').then(d => { SPOTS = d; if (places.length && S.tab === 'today') render(true); }).catch(() => {});
  Promise.all(['settings.json', 'places.json', 'events.json', 'artists.json', 'guides.json'].map(getJSON).concat(getJSON('takeovers.json').catch(() => null), getFeed(), getPublished(), getJSON('bites.json').catch(() => null), getJSON('board.json').catch(() => null), getJSON('polaroids.json').catch(() => null), getJSON('fixes.json').catch(() => null), getJSON('offers.json').catch(() => null))).then(([settings, pl, ev, ar, gu, takeovers, feed, pub, biteData, boardData, pol, fixes, offerData]) => {
    // a frame approved in /admin/ for a spot that already has frames here joins them (it goes first) instead of replacing them
    const okFrame = f => f && f.id && f.src && f.win && f.cap;
    BRANDED = Object.fromEntries(((pol && pol.frames) || []).filter(okFrame).map(f => [f.id, f]));
    ((pub && pub.polaroids) || []).filter(okFrame).forEach(f => {
      const e = BRANDED[f.id];
      BRANDED[f.id] = e && e.src !== f.src ? { ...f, more: [{ src: e.src, win: e.win, cap: e.cap, site: e.site, full: e.full }, ...(e.more || []), ...(f.more || [])] } : f;
    });
    if (pub) { pl = mergeById(pl, pub.places); ar = mergeArtists(ar, pub.artists); ev = mergeById(ev, pub.events); ar = [...ar.filter(a => a.source !== 'ace'), ...ar.filter(a => a.source === 'ace')]; }
    // corrections to sign-ups (typos, a wrong time), kept in site/data/fixes.json, laid on top of what they sent
    if (fixes) { const fix = (list, f) => f ? list.map(x => f[x.id] && !x.whole ? { ...x, ...f[x.id] } : x).filter(x => !x.hidden) : list; pl = fix(pl, fixes.places); ev = fix(ev, fixes.events); ar = fix(ar, fixes.artists); }
    // a listing that moved to a new id (a double removed in fixes.json, or merged in /admin/): events, bites, notes
    // and offerings still tagged with the old one follow it, and so do links to the old one
    MOVED = { ...((fixes && fixes.moved) || {}) };
    FEED_RULES = (fixes && fixes.feedRules) || [];
    pl.concat(ar).forEach(x => { if (x && x.movedTo) MOVED[x.id] = x.movedTo; });
    { const follow = x => x && MOVED[x.place] ? { ...x, place: MOVED[x.place] } : x;
      ev = ev.map(follow); if (pub) { pub.bites = (pub.bites || []).map(follow); pub.notes = (pub.notes || []).map(follow); pub.offers = (pub.offers || []).map(follow); } }
    pl = pl.filter(shown); ev = ev.filter(shown); ar = ar.filter(shown);
    heroPhoto = settings.heroPhoto && settings.heroPhoto.src ? settings.heroPhoto : null;
    const keep = x => settings.showExamples || !x.example;
    places = pl.filter(keep).filter(walkableFromEaston); P = Object.fromEntries(places.map(p => [p.id, p]));
    // paused on holidays: no specials anywhere (tags, the One Sheet, plans), just the note in the Small Bites section
    bites = isHoliday() ? [] : mergeById((biteData && biteData.bites) || [], pub && pub.bites).filter(shown).filter(keep).filter(b => b.id && b.offer && (b.example ? b.name : P[b.place]) && !(b.end && b.end < NOW.ymd));
    // the bulletin board: notes and Polaroids pinned from /admin/, newest first; the examples only while it's new
    const pinned = ((pub && pub.notes) || []).filter(n => n && n.id && (n.text || n.photo)).sort((a, b) => String(b.listed || '').localeCompare(String(a.listed || '')));
    notes = (pinned.length >= 3 ? pinned : [...pinned, ...((boardData && boardData.notes) || []).filter(keep)]).map(n => ({ ...n, place: P[n.place] ? n.place : '' }));
    loadLikes();
    events = ev.filter(keep).filter(e => !e.place || P[e.place]);
    if (feed && Array.isArray(feed.events)) {
      const have = new Set(events.map(e => (e.title + '|' + (e.date || '')).toLowerCase())), mine = new Set(((pub && pub.events) || []).map(e => e && e.id));
      // the calendars in the feed's order (the downtown ones before Discover Lehigh Valley), so a place's own listing wins a tie
      const rank = e => { const i = (feed.sources || []).findIndex(s => s.id === e.source); return i < 0 ? 99 : i; };
      events = events.concat(feed.events.filter(e => e.date && e.title && !mine.has(e.id)).sort((a, b) => rank(a) - rank(b)).map(feedEvent).filter(e => !e.hidden && !have.has((e.title + '|' + e.date).toLowerCase())));
    }
    artists = ar.filter(keep);
    guides = gu.filter(keep).filter(g => g.stops.every(s => P[s.place])); G = Object.fromEntries(guides.map(g => [g.id, g]));
    occurrences = expandEvents(14);
    later = laterEvents();
    CAMPS = ((offerData && offerData.campaigns) || []).filter(c => c && c.id && c.hash);
    OFFERS = ((pub && pub.offers) || []).filter(o => o && o.id && o.title && !o.hidden && campOf(o.campaign) && (o.place ? P[o.place] : o.name));
    TO = pickTakeovers(withSpots(takeovers || {}, pub && pub.spots), keep);
    if (TO.season && TO.season.theme) document.documentElement.dataset.season = TO.season.theme;
    if (location.hash) fromHash(); else render();
    if (location.hash === '#welcome') render();
  }).catch(() => {
    $('#screen').innerHTML = '<p class="empty">We couldn\'t load Easton just now. Check your connection and try again.</p>';
  });

  if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
})();
