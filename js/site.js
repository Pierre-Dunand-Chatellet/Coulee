(function () {
  'use strict';

  var els = [].slice.call(document.querySelectorAll('.reveal')).filter(function (el) {
    return !el.closest('#scene');
  });

  if (!('IntersectionObserver' in window)) {
    els.forEach(function (el) { el.classList.add('is-in'); });
    return;
  }
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
    });
  }, { rootMargin: '0px', threshold: 0 });
  els.forEach(function (el) { io.observe(el); });
})();
