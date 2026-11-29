(function () {
  'use strict';

  var D = window.COULEE;
  if (!D) return;

  var v = 50 / D.RECORDS.H.crawl.t;

  var half = document.getElementById('half-t');
  if (half) half.textContent = D.fr(25 / v, 1);

  var live = document.getElementById('live-m');
  if (!live) return;

  var shown = -1;
  function tick() {
    if (!document.hidden) {
      var m = Math.floor(performance.now() / 1000 * v);
      if (m !== shown) {
        shown = m;
        live.textContent = String(m).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
        if (m >= 10000) live.parentNode.classList.add('is-long');
      }
    }
  }
  tick();
  setInterval(tick, 250);
})();
