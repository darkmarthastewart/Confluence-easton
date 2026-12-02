/* Tape: every scrap of paper (.enamel, .tin, .shoppe) gets a strip of real tape across its top edge. Strips are dealt
   in page order from a mixed deck, so neighbours never match, and each has its own tilt, length and spot. The deck
   keeps look-alikes apart (the two oranges, the pale yellows). Runs on every page and on anything added later. */
(function () {
  'use strict';
  var DECK = 9, n = 0;
  function deal(root) {
    var els = (root.matches && root.matches('.enamel,.tin,.shoppe') ? [root] : []).concat([].slice.call(root.querySelectorAll ? root.querySelectorAll('.enamel,.tin,.shoppe') : []));
    els.forEach(function (el) { if (!el.hasAttribute('data-tape')) el.setAttribute('data-tape', String(n++ % DECK)); });
  }
  function start() {
    deal(document.body);
    new MutationObserver(function (m) {
      for (var i = 0; i < m.length; i++) for (var j = 0; j < m[i].addedNodes.length; j++) { var a = m[i].addedNodes[j]; if (a.nodeType === 1) deal(a); }
    }).observe(document.body, { childList: true, subtree: true });
  }
  // a fresh screen starts the deal over, so the same screen always looks the same
  window.addEventListener('hashchange', function () { n = 0; });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
