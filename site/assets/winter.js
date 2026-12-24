/* Winter dressing for the holidays: snow piled on the paper cards with a few icicles, light snow falling,
   and strings of old-fashioned Christmas lights across the top of Today. Everything here is decoration:
   nothing is clickable and nothing covers a tap. It turns itself on and off by date (Easton time), so there's
   nothing to undo after the season. With "reduce motion" on, the snow stops falling and the lights hold still. */
(function () {
  'use strict';
  const FROM = '2026-12-01', UNTIL = '2027-01-06'; // through Three Kings Day
  const ymd = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
  if (ymd < FROM || ymd > UNTIL) return;
  const still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.documentElement.classList.add('winter-fx');

  // a little seeded randomness, so a card's snow looks the same every time it's drawn
  const rng = seed => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

  const css = `
html.winter-fx #screen{position:relative}
.snowcap{position:absolute;left:-7px;top:-17px;height:46px;z-index:1;pointer-events:none;overflow:visible;filter:drop-shadow(0 2px 2px rgba(20,30,60,.18))}
html.winter-fx :is(.enamel,.tin,.shoppe).has-snow::after{z-index:3}
.has-snow.list{position:relative}
html.winter-fx #screen > .hero{margin-top:34px}
@media (min-width:700px){html.winter-fx #screen > .hero{margin-top:46px}}
.xmas-lights{position:absolute;left:0;top:0;width:100%;height:190px;z-index:4;pointer-events:none;overflow:visible}
.xmas-lights .bulb{transform-box:fill-box;transform-origin:50% 0}
.xmas-lights .glow{opacity:.55}
@keyframes xl-glow{0%,100%{opacity:.55}50%{opacity:.3}}
.xmas-lights .glow{animation:xl-glow var(--d,5s) ease-in-out var(--dl,0s) infinite}
@media (prefers-reduced-motion:reduce){.xmas-lights .glow{animation:none}}
#snowfall{position:fixed;inset:0;width:100%;height:100%;z-index:30;pointer-events:none}
html[data-tab="map"] #snowfall{display:none}
`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  /* ---------- snow on the cards ---------- */
  function capSvg(w, seed) {
    // a drift that rounds over both top corners of the card and hangs a little down each side, so it never looks cut off
    const r = rng(seed), W = Math.max(60, Math.round(w)), base = 21, e = 7; // e: how far in from the svg edge the card starts
    let top = `M${e - 4} ${base + 9} C${e - 7} ${base - 2} ${e - 2} ${base - 12} ${e + 10} ${base - 13}`;
    let x = e + 10;
    while (x < W - e - 10) { const nx = Math.min(W - e - 10, x + 30 + r() * 50), peak = r() * 6; top += ` Q${(x + nx) / 2} ${peak - 4} ${nx} ${base - 13 + r() * 5}`; x = nx; }
    top += ` C${W - e + 2} ${base - 12} ${W - e + 7} ${base - 2} ${W - e + 4} ${base + 9}`;
    // the underside, right to left: a rounded lobe at each corner, icicles in between
    let under = ` Q${W - e + 1} ${base + 13} ${W - e - 5} ${base + 11} Q${W - e - 10} ${base + 9} ${W - e - 12} ${base + 2}`;
    x = W - e - 12;
    while (x > e + 14) {
      const nx = Math.max(e + 14, x - (10 + r() * 26));
      if (r() < 0.55 && x - nx > 9) {
        const len = 6 + r() * 13, mid = (x + nx) / 2, half = 3 + r() * 3;
        under += ` L${mid + half} ${base + 1} Q${mid + 1} ${base + len} ${mid} ${base + len + 1.5} Q${mid - 1} ${base + len} ${mid - half} ${base + 1} L${nx} ${base + 1}`;
      } else under += ` Q${(x + nx) / 2} ${base + 3 + r() * 3} ${nx} ${base}`;
      x = nx;
    }
    under += ` Q${e + 10} ${base + 9} ${e + 5} ${base + 11} Q${e - 1} ${base + 13} ${e - 4} ${base + 9} Z`;
    const d = top + under;
    return `<svg class="snowcap" viewBox="0 -4 ${W} 46" preserveAspectRatio="none" style="width:${W}px" aria-hidden="true" focusable="false">
      <path d="${d}" fill="#D7E6F5" transform="translate(0 1.5)"/><path d="${d}" fill="#FBFDFF"/>
      <path d="${top}" fill="none" stroke="#FFFFFF" stroke-width="2.5" opacity=".9"/></svg>`;
  }
  function capCards(root) {
    root.querySelectorAll(':is(.enamel,.tin,.shoppe,.list):not(.has-snow)').forEach(el => {
      if (el.closest('.sheet, #welcome, .seg, .chips') || el.parentElement.closest('.enamel,.tin,.shoppe,.list')) return;
      const w = el.offsetWidth; if (w < 150) return;
      el.classList.add('has-snow');
      el.style.paddingTop = (parseFloat(getComputedStyle(el).paddingTop) || 0) + 14 + 'px';
      el.insertAdjacentHTML('afterbegin', capSvg(w + 12, hash((el.textContent || '').slice(0, 40) + w)));
    });
  }

  /* ---------- the lights across the top of Today ---------- */
  const COLORS = ['#FF3B30', '#2E9BFF', '#FFB21A', '#FF3B30', '#2E9BFF', '#FFB21A'];
  function strand(W, y0, y1, sag, spacing, seed, offset) {
    const r = rng(seed), cx = W / 2, cy = (y0 + y1) / 2 + sag * 2 - (y0 + y1) / 2 + Math.min(y0, y1);
    const pt = t => [(1 - t) * (1 - t) * -10 + 2 * (1 - t) * t * cx + t * t * (W + 10), (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1];
    let out = `<path d="M-10 ${y0} Q${cx} ${cy} ${W + 10} ${y1}" fill="none" stroke="#141414" stroke-width="2.2"/>`;
    const n = Math.max(5, Math.round(W / spacing));
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5 + offset) / n; if (t <= 0 || t >= 1) continue;
      const [x, y] = pt(t), [x2, y2] = pt(Math.min(1, t + 0.01));
      const ang = Math.atan2(y2 - y, x2 - x) * 180 / Math.PI + (r() - 0.5) * 18;
      const c = COLORS[(i + seed) % COLORS.length];
      out += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${ang.toFixed(1)})"><g transform="rotate(${(-ang + (r() - .5) * 24).toFixed(1)})">
        <ellipse class="glow" cx="0" cy="17" rx="13" ry="16" fill="${c}" filter="url(#xl-blur)" style="--d:${(4 + r() * 3).toFixed(1)}s;--dl:-${(r() * 5).toFixed(1)}s"/>
        <rect x="-4.5" y="0" width="9" height="8" rx="2" fill="#151515"/>
        <path d="M-5 7.5 C-7 13 -6.5 21 0 27 C6.5 21 7 13 5 7.5 Z" fill="${c}"/>
        <path d="M-2.4 10 C-3.4 14 -3 18 -1.2 21" stroke="#fff" stroke-opacity=".55" stroke-width="1.6" fill="none" stroke-linecap="round"/></g></g>`;
    }
    return out;
  }
  function lights() {
    const scr = document.getElementById('screen'); if (!scr) return;
    const hero = scr.querySelector('.hero');
    const old = scr.querySelector('.xmas-lights');
    if (!hero) { if (old) old.remove(); return; }
    const W = scr.clientWidth; if (old && +old.dataset.w === W) return;
    if (old) old.remove();
    const big = W > 700;
    const svg = `<svg class="xmas-lights" data-w="${W}" viewBox="0 0 ${W} 190" aria-hidden="true" focusable="false">
      <defs><filter id="xl-blur" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="5"/></filter></defs>
      ${strand(W, big ? 2 : 0, big ? 14 : 8, big ? 34 : 26, big ? 78 : 52, 1, 0)}
      ${strand(W, big ? 26 : 20, big ? -8 : -6, big ? 20 : 15, big ? 92 : 64, 4, 0.3)}</svg>`;
    scr.insertAdjacentHTML('afterbegin', svg);
  }

  /* ---------- falling snow ---------- */
  function snowfall() {
    if (still) return;
    const cv = document.createElement('canvas'); cv.id = 'snowfall'; cv.setAttribute('aria-hidden', 'true');
    document.body.appendChild(cv);
    const ctx = cv.getContext('2d'); let W, H, dpr, flakes = [];
    const size = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1); W = innerWidth; H = innerHeight;
      cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round(Math.min(110, W * H / 9000));
      while (flakes.length < n) flakes.push(make(true)); flakes.length = n;
    };
    const make = any => ({ x: Math.random() * W, y: any ? Math.random() * H : -6, r: 1 + Math.random() * 2.4, v: 18 + Math.random() * 34, s: Math.random() * 6.28, a: 0.55 + Math.random() * 0.4 });
    size(); addEventListener('resize', size);
    let last = performance.now();
    const tick = now => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      ctx.clearRect(0, 0, W, H);
      for (const f of flakes) {
        f.y += f.v * dt; f.s += dt * 0.8; f.x += Math.sin(f.s) * 12 * dt;
        if (f.y > H + 6) Object.assign(f, make(false));
        ctx.globalAlpha = f.a; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283); ctx.fill();
      }
      if (!document.hidden) requestAnimationFrame(tick);
    };
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { last = performance.now(); requestAnimationFrame(tick); } });
    requestAnimationFrame(tick);
  }

  /* ---------- keep it on whatever screen is showing ---------- */
  let queued = false;
  const dress = () => { queued = false; const scr = document.getElementById('screen'); if (!scr || scr.hidden) return; lights(); capCards(scr); };
  const later = () => { if (!queued) { queued = true; requestAnimationFrame(dress); } };
  const start = () => {
    const scr = document.getElementById('screen'); if (!scr) return;
    new MutationObserver(later).observe(scr, { childList: true });
    addEventListener('resize', () => { document.querySelectorAll('.has-snow').forEach(el => { el.classList.remove('has-snow'); el.style.paddingTop = ''; const s = el.querySelector(':scope > .snowcap'); s && s.remove(); }); later(); });
    later(); snowfall();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
