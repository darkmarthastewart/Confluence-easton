/*!
 * Stardust: a gold-bronze tail that follows the cursor (or a finger). Made for Stone Gallery by Aerin Soroka.
 * One smooth line that thins and fades behind the cursor, with a tight, concentrated glow at the tip.
 * A click blooms with a soft glow and turns the word under it to gold for a moment.
 * Gold-bronze reads on both light and dark pages: over dark it glows, over light it deepens so it never disappears.
 * Never blocks clicks, taps or scrolling; stays off for people who ask for reduced motion.
 */
(function () {
  "use strict";
  if (window.Stardust) return;
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  var TAIL_MS = 420;     // how long the tail lingers behind the cursor
  var REST_MS = 550;     // how long the glow stays after the cursor stops
  var BLOOM_MS = 900;    // a click's bloom of light
  var GILD_MS = 1100;    // how long a clicked word stays lit
  // gold-bronze: warm, a little deeper than gold, so it holds up on sand and white
  var GB = [214, 160, 80], GB_HOT = [255, 232, 176];         // on dark: glows
  var GB_L = [166, 112, 40], GB_L_HOT = [196, 140, 58];      // on light: deeper bronze, drawn normally
  var shade = new WeakMap();
  var cv, ctx, W = 0, H = 0, DPR = 1, pts = [], blooms = [], head = null, running = false, hover = 0, hoverTarget = 0;

  // dark = true when the nearest solid background behind this element is dark (pictures and the embedded catalog count as dark)
  function darkAt(el) {
    if (!el || el.nodeType !== 1) return document.body ? darkAt(document.body) : true;
    if (shade.has(el)) return shade.get(el);
    var v, tag = el.tagName;
    if (tag === "IMG" || tag === "IFRAME" || tag === "VIDEO" || tag === "CANVAS" || tag === "svg") v = true;
    else {
      var m = getComputedStyle(el).backgroundColor.match(/[\d.]+/g);
      if (m && (m.length < 4 || +m[3] > 0.5)) v = (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255 < 0.5;
      else if (el.parentElement) v = darkAt(el.parentElement);
      else v = false;
    }
    shade.set(el, v); return v;
  }
  function pal(dk) { return dk ? { g: GB, h: GB_HOT, op: "lighter", m: 1 } : { g: GB_L, h: GB_L_HOT, op: "source-over", m: 1.35 }; }
  function rgba(c, a) { return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + Math.max(0, Math.min(1, a)).toFixed(3) + ")"; }
  function kick() { if (!running) { running = true; requestAnimationFrame(frame); } }

  function setup() {
    cv = document.createElement("canvas");
    cv.setAttribute("aria-hidden", "true");
    cv.style.cssText = "position:fixed;left:0;top:0;pointer-events:none;z-index:2147483646";
    document.body.appendChild(cv);
    ctx = cv.getContext("2d");
    size();
    window.addEventListener("resize", size);
    // pointerrawupdate (where there is one) arrives sooner than pointermove, so the glow keeps up with the mouse
    // (both are listened for; the second report of the same spot is ignored)
    function onPointer(e) {
      if (e.pointerType === "touch") return;
      // where the browser expects the pointer to be by the next frame, so the glow sits under it, not behind it
      var pr = e.type === "pointermove" && e.getPredictedEvents && e.getPredictedEvents(), q = pr && pr.length ? pr[pr.length - 1] : null;
      move(e.clientX, e.clientY, e.type === "pointermove" ? e.target : null, q ? q.clientX : null, q ? q.clientY : null);
    }
    if ("onpointerrawupdate" in window) window.addEventListener("pointerrawupdate", onPointer, { passive: true });
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("touchmove", function (e) { var p = e.touches && e.touches[0]; if (p) move(p.clientX, p.clientY, null); }, { passive: true });
    window.addEventListener("touchend", lift, { passive: true });
    document.addEventListener("mouseleave", lift);
    // listened for on the window, so the page's own click handlers have already run (and re-drawn) by the time we gild
    window.addEventListener("click", function (e) { bloom(e.clientX, e.clientY, e.target); gild(e.clientX, e.clientY, e.target); });
    var css = document.createElement("style");
    css.textContent =
      ".sd-gild{background:linear-gradient(100deg,#b07a34 0%,#e9c27a 30%,#fbe9c2 46%,#d6a052 60%,#9c6a2a 80%,#b07a34 100%);" +
      "background-size:250% 100%;-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;color:transparent;" +
      "animation:sd-gild " + GILD_MS + "ms ease-out forwards}" +
      "@keyframes sd-gild{0%{background-position:100% 0;filter:drop-shadow(0 0 0 rgba(230,175,95,0))}" +
      "25%{filter:drop-shadow(0 0 10px rgba(230,175,95,.6))}" +
      "70%{background-position:0 0;filter:drop-shadow(0 0 5px rgba(230,175,95,.35))}" +
      "100%{background-position:0 0;filter:drop-shadow(0 0 0 rgba(230,175,95,0))}}" +
      ".sd-gild.sd-l{background-image:linear-gradient(100deg,#6e4614 0%,#a8722a 30%,#dba552 46%,#a8722a 60%,#6e4614 80%,#8c5d20 100%);animation-name:sd-gild-l}" +
      "@keyframes sd-gild-l{0%{background-position:100% 0;filter:drop-shadow(0 0 0 rgba(190,130,55,0))}" +
      "25%{filter:drop-shadow(0 0 8px rgba(190,130,55,.5))}" +
      "70%{background-position:0 0;filter:drop-shadow(0 0 4px rgba(190,130,55,.3))}" +
      "100%{background-position:0 0;filter:drop-shadow(0 0 0 rgba(190,130,55,0))}}";
    document.head.appendChild(css);
  }
  function size() {
    var dpr = Math.min(2, window.devicePixelRatio || 1), w = window.innerWidth, h = window.innerHeight;
    if (w === W && h === H && dpr === DPR) return; // nothing changed: never touch the canvas (a resize can't set off another)
    DPR = dpr; W = w; H = h;
    // sized to exactly the visible window, in pixels: with 100vh, iPad and iPhone Safari stretched the canvas taller than
    // the window (the toolbars' height), so the glow drew below the pointer, further off the lower it went
    cv.style.width = W + "px"; cv.style.height = H + "px";
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  function lift() { head = null; pts.length = 0; }

  var lastEl = null, elAt = 0;
  function move(x, y, el, px, py) {
    var t = performance.now();
    // rawupdate events carry no target; look it up now and then (it's the costly part), not on every event
    if (!el && t - elAt > 60) { el = document.elementFromPoint(x, y); elAt = t; lastEl = el; }
    else if (!el) el = lastEl;
    var dk = el ? darkAt(el) : (head ? head.dk : darkAt(null));
    hoverTarget = el && el.closest && el.closest("a,button,[data-act],input,select,label") ? 1 : 0;
    if (head && Math.hypot(x - head.x, y - head.y) < 1.5) { if (el) { head.dk = dk; lastEl = el; } return; }
    // how fast the pointer is going (smoothed, in px per ms), so the glow can be drawn where the pointer will be
    // by the time the screen shows it: the system cursor is drawn straight away, our canvas a frame or two later
    var vx = 0, vy = 0;
    if (head) { var dt = Math.max(1, t - head.t);
      if (dt < 100) { vx = head.vx * 0.35 + ((x - head.x) / dt) * 0.65; vy = head.vy * 0.35 + ((y - head.y) / dt) * 0.65; } }
    if (px == null) { px = x; py = y; }
    head = { x: x, y: y, t: t, dk: dk, px: px, py: py, vx: vx, vy: vy };
    pts.push(head);
    kick();
  }

  // a click: a soft bloom of warm light
  function bloom(x, y, el) {
    var t = performance.now(), dk = darkAt(el);
    blooms.push({ x: x, y: y, t: t, dk: dk });
    kick();
  }

  // the word under the click turns to gold for a moment, then goes back to how it was
  function gild(x, y, target) {
    if (target && target.closest && target.closest("input,textarea,select,svg,canvas")) return;
    var node, off;
    if (document.caretPositionFromPoint) { var c = document.caretPositionFromPoint(x, y); if (c) { node = c.offsetNode; off = c.offset; } }
    else if (document.caretRangeFromPoint) { var r = document.caretRangeFromPoint(x, y); if (r) { node = r.startContainer; off = r.startOffset; } }
    if (!node || node.nodeType !== 3 || !node.parentNode || node.parentNode.classList.contains("sd-gild")) return;
    var txt = node.data, a = off, b = off;
    while (a > 0 && /\S/.test(txt[a - 1])) a--;
    while (b < txt.length && /\S/.test(txt[b])) b++;
    if (b <= a) return;
    // only gild if the click really landed on that word, not on empty space beside it
    var range = document.createRange(); range.setStart(node, a); range.setEnd(node, b);
    var box = range.getBoundingClientRect();
    if (x < box.left - 4 || x > box.right + 4 || y < box.top - 4 || y > box.bottom + 4) return;
    var span = document.createElement("span"); span.className = darkAt(node.parentNode) ? "sd-gild" : "sd-gild sd-l";
    try { range.surroundContents(span); } catch (err) { return; }
    setTimeout(function () {
      var p = span.parentNode; if (!p) return;
      while (span.firstChild) p.insertBefore(span.firstChild, span);
      p.removeChild(span); p.normalize();
    }, GILD_MS + 50);
  }

  // the tip of the stardust: where the pointer is now plus where it's heading over the screen's delay (LEAD_MS),
  // so it sits under the system cursor instead of chasing it; once the pointer stops, it settles right on it
  var LEAD_MS = 34, MAX_LEAD = 60;
  function tipAt(now) {
    var age = now - head.t, f = Math.max(0, 1 - age / 90);
    if (!f) return [head.x, head.y];
    var ahead = (age + LEAD_MS) * f, dx = head.vx * ahead, dy = head.vy * ahead, d = Math.hypot(dx, dy);
    if (d > MAX_LEAD) { dx *= MAX_LEAD / d; dy *= MAX_LEAD / d; }
    // the browser's own guess, when it gives one, is closer than ours for the first moments
    if (head.px !== head.x || head.py !== head.y) { var w = Math.max(0, 1 - age / 30); dx = dx * (1 - w) + (head.px - head.x) * w; dy = dy * (1 - w) + (head.py - head.y) * w; }
    return [head.x + dx, head.y + dy];
  }
  function glowDot(x, y, r, P, a, hot) {
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(hot ? P.h : P.g, a));
    g.addColorStop(0.45, rgba(P.g, a * 0.45));
    g.addColorStop(1, rgba(P.g, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill();
  }
  function frame(now) {
    ctx.clearRect(0, 0, W, H);
    hover += (hoverTarget - hover) * 0.15;
    while (pts.length && now - pts[0].t > TAIL_MS) pts.shift();
    blooms = blooms.filter(function (b) { return now - b.t < BLOOM_MS; });

    // the tail: one smooth line of gold-bronze that thins and fades behind the cursor
    var n = pts.length;
    if (n > 1) {
      ctx.globalCompositeOperation = "source-over";
      ctx.lineCap = "butt"; ctx.lineJoin = "round";
      for (var i = 1; i < n; i++) {
        var p0 = pts[i - 1], p1 = pts[i];
        var k = Math.max(0, 1 - (now - p1.t) / TAIL_MS) * (i / n);   // 1 at the cursor, 0 at the end
        k = k * k * (3 - 2 * k);
        var P = pal(p1.dk);
        ctx.strokeStyle = rgba(k > 0.6 ? P.h : P.g, (p1.dk ? 0.8 : 0.85) * k);
        ctx.lineWidth = 0.4 + 3.6 * k;
        ctx.beginPath();
        if (i > 1) { var pm = pts[i - 2]; ctx.moveTo((pm.x + p0.x) / 2, (pm.y + p0.y) / 2); ctx.quadraticCurveTo(p0.x, p0.y, (p0.x + p1.x) / 2, (p0.y + p1.y) / 2); }
        else { ctx.moveTo(p0.x, p0.y); ctx.lineTo((p0.x + p1.x) / 2, (p0.y + p1.y) / 2); }
        ctx.stroke();
      }
      // close the last half-segment up to the cursor
      var pa = pts[n - 2], pb = pts[n - 1], P2 = pal(pb.dk), kk = Math.max(0, 1 - (now - pb.t) / TAIL_MS);
      ctx.strokeStyle = rgba(P2.h, 0.8 * kk); ctx.lineWidth = 0.4 + 3.6 * kk;
      ctx.beginPath(); ctx.moveTo((pa.x + pb.x) / 2, (pa.y + pb.y) / 2); ctx.lineTo(pb.x, pb.y);
      if (pb === head) { var tp = tipAt(now); ctx.lineTo(tp[0], tp[1]); }
      ctx.stroke();
    }

    // the glow: tight and concentrated at the cursor, a little bigger over things you can click
    var rest = head ? Math.max(0, 1 - (now - head.t) / REST_MS) : 0;
    if (rest > 0) {
      rest = rest * rest * (3 - 2 * rest);
      // the glow sits where the pointer is heading; once it stops, it settles on the pointer itself
      var tip = tipAt(now), x = tip[0], y = tip[1];
      var T = pal(head.dk), grow = 1 + 0.3 * hover;
      ctx.globalCompositeOperation = T.op;
      glowDot(x, y, 16 * grow, T, (head.dk ? 0.42 : 0.34) * T.m * rest, false);
      glowDot(x, y, 6 * grow, T, (head.dk ? 0.95 : 0.8) * rest, true);
      ctx.fillStyle = rgba(head.dk ? [255, 250, 236] : T.h, (head.dk ? 0.95 : 0.85) * rest);
      ctx.beginPath(); ctx.arc(x, y, 2 * grow, 0, 6.2832); ctx.fill();
    }

    // click blooms: a warm glow that swells out and fades
    blooms.forEach(function (b) {
      var k = (now - b.t) / BLOOM_MS, e = 1 - Math.pow(1 - k, 2);
      var lvl = k < 0.18 ? k / 0.18 : Math.pow(1 - (k - 0.18) / 0.82, 1.6);
      var F = pal(b.dk); ctx.globalCompositeOperation = F.op;
      var R = 26 + 46 * e, g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, R);
      g.addColorStop(0, rgba(F.h, (b.dk ? 0.55 : 0.4) * lvl));
      g.addColorStop(0.35, rgba(F.g, (b.dk ? 0.3 : 0.24) * lvl));
      g.addColorStop(1, rgba(F.g, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(b.x, b.y, R, 0, 6.2832); ctx.fill();
    });

    ctx.globalCompositeOperation = "source-over";
    if (pts.length > 1 || blooms.length || rest > 0) requestAnimationFrame(frame);
    else { running = false; ctx.clearRect(0, 0, W, H); }
  }

  window.Stardust = true;
  if (document.body) setup(); else document.addEventListener("DOMContentLoaded", setup);
})();
