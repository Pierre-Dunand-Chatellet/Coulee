(function () {
  'use strict';

  var NG       = window.NAGEUR;
  var SURFACE  = 540;
  var START    = { x: NG.DEPART.x, y: NG.DEPART.y };
  var ENTRY    = { x: 1070, y: SURFACE };
  var CORPS    = NG.etendue(2);
  var PAN      = 600;

  var ANCHOR_X = 0.76;
  var LOCK_X   = 0.66;
  var LOCK_Y   = 0.58;

  var P_FLY_A = 0.08, P_LOCK = 0.42;
  var P_TEXT = 0.6, P_FIN = 0.7;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function norm(v, a, b) { return clamp((v - a) / (b - a), 0, 1); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  function bezier(x1, y1, x2, y2) {
    var cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
    var cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
    return function (x) {
      var t = x, i, e, d;
      for (i = 0; i < 6; i++) {
        e = ((ax * t + bx) * t + cx) * t - x;
        if (Math.abs(e) < 1e-5) break;
        d = (3 * ax * t + 2 * bx) * t + cx;
        if (Math.abs(d) < 1e-6) break;
        t -= e / d;
      }
      return ((ay * t + by) * t + cy) * t;
    };
  }
  var easeOut = bezier(0.23, 1, 0.32, 1);

  var scene   = document.getElementById('scene');
  var stage   = document.getElementById('stage');
  var world   = document.getElementById('world');
  var swimmer = document.getElementById('swimmer');
  var copy    = document.getElementById('heroCopy');
  var rail    = copy.querySelector('.copy-rail');
  var below   = copy.querySelector('.below');
  var cue     = document.getElementById('cue');
  var mini    = document.getElementById('mini');
  var corps   = document.getElementById('corps');
  var chevrons = [].slice.call(document.querySelectorAll('#splash .ch'));

  var k = 1, vw = 0, vh = 0, sceneTop = 0, track = 1;
  var surfaceFin = LOCK_Y;
  var fin = { x: 0, y: 0 };
  var pFollowEnd = 0;
  var camFrom = 0;

  function measure() {
    vw = stage.clientWidth;
    vh = stage.clientHeight;
    k = vw <= 640
      ? Math.max(vw / 760, vh / 1280)
      : Math.max(vw / 1520, vh / 1000);
    sceneTop = scene.offsetTop;
    track = Math.max(1, scene.offsetHeight - stage.offsetHeight);

    surfaceFin = vw <= 640 ? 0.3 : 0.36;
    placerFin();

    var meet = ENTRY.x + (ANCHOR_X - LOCK_X) * vw / k;
    var t = clamp((START.x - meet) / (START.x - ENTRY.x), 0, 1);
    var pMeet = P_FLY_A + t * (P_LOCK - P_FLY_A);
    pFollowEnd = clamp(2 * pMeet - P_LOCK, P_FLY_A, P_LOCK);
    camFrom = ANCHOR_X * vw / k - swimmerAt(pFollowEnd).x;
  }

  function placerFin() {
    var eau = vh * (1 - surfaceFin);
    var long = (CORPS.droite - CORPS.gauche) * k;
    var texte = 0;
    [].forEach.call(below.querySelectorAll('.lede, .hero-nav a'), function (el) {
      texte = Math.max(texte, el.getBoundingClientRect().right);
    });
    var aCote = vw - texte >= long + 64;
    var milieu = aCote ? (texte + vw) / 2 : vw / 2;
    var fond = aCote ? eau * 0.42 : below.offsetHeight + (eau - below.offsetHeight) * 0.3;
    fin.x = (milieu - (CORPS.droite + CORPS.gauche) / 2 * k) / k - lockCamX() - PAN;
    fin.y = SURFACE + fond / k;
  }

  var ARC = 90;
  var DROP = ENTRY.y - START.y;

  function flightAngle(t) {
    var vx = ENTRY.x - START.x;
    var vy = -ARC * Math.PI * Math.cos(Math.PI * t) + 2 * DROP * t;
    return Math.atan2(-vy, -vx) * 180 / Math.PI;
  }

  function swimmerAt(p) {
    if (p <= P_FLY_A) {
      return { x: START.x, y: START.y, rot: 0 };
    }
    if (p <= P_LOCK) {
      var t = norm(p, P_FLY_A, P_LOCK);
      return {
        x: lerp(START.x, ENTRY.x, t),
        y: START.y - ARC * Math.sin(Math.PI * t) + DROP * t * t,
        rot: flightAngle(t) * norm(p, P_FLY_A, 0.13)
      };
    }
    var u = norm(p, P_LOCK, P_FIN);
    var e = 1 - Math.pow(1 - u, 1.6);
    return {
      x: lerp(ENTRY.x, fin.x, e),
      y: lerp(ENTRY.y + 22, fin.y, e) + 11 * Math.sin(u * Math.PI * 4),
      rot: flightAngle(1) * Math.pow(1 - u, 2)
    };
  }

  function lockCamX() { return LOCK_X * vw / k - ENTRY.x; }

  function surfaceAt(p) {
    var u = norm(p, P_LOCK, P_FIN);
    return lerp(LOCK_Y, surfaceFin, u * u * (3 - 2 * u));
  }

  function cameraAt(p) {
    var camY = surfaceAt(p) * vh / k - SURFACE;
    if (p >= P_LOCK) {
      return { x: lockCamX() + PAN * (1 - Math.pow(1 - norm(p, P_LOCK, P_FIN), 1.6)), y: camY };
    }

    if (p <= pFollowEnd) return { x: ANCHOR_X * vw / k - swimmerAt(p).x, y: camY };

    var t = norm(p, pFollowEnd, P_LOCK);
    return { x: lerp(camFrom, lockCamX(), 1 - (1 - t) * (1 - t)), y: camY };
  }

  var last = { world: '', rail: '', swimmer: '', pose: '', chev: [], cue: null, mini: null, settled: null };
  var revealed = false;
  var done = false;

  function setOpacity(el, v, store, i) {
    v = Math.round(v * 100) / 100;
    if (store[i] === v) return;
    store[i] = v;
    el.style.opacity = v;
  }

  var P_EXT = 0.15, P_STREAM = 0.27;
  function poseAt(p) {
    var a = 1 - Math.pow(1 - norm(p, P_FLY_A, P_EXT), 2.2);
    var b = norm(p, P_EXT, P_STREAM);
    return a + b * b * (3 - 2 * b);
  }

  function ondeAt(p) {
    var u = norm(p, P_LOCK, P_FIN);
    var enveloppe = norm(p, 0.44, 0.5) * (1 - norm(p, 0.6, P_FIN));
    return enveloppe * Math.sin(u * Math.PI * 4 - 1.1);
  }

  function render(p) {
    var cam = cameraAt(p);
    var s = swimmerAt(p);

    var w = 'translate3d(' + (cam.x * k).toFixed(2) + 'px,' + (cam.y * k).toFixed(2) + 'px,0) scale(' + k.toFixed(4) + ')';
    if (w !== last.world) { world.style.transform = w; last.world = w; }

    var ra = 'translate3d(0,' + ((surfaceAt(p) - LOCK_Y) * vh).toFixed(2) + 'px,0)';
    if (ra !== last.rail) { rail.style.transform = ra; last.rail = ra; }

    var sx = (s.x + cam.x) * k, sy = (s.y + cam.y) * k;
    var sw = 'translate3d(' + sx.toFixed(2) + 'px,' + sy.toFixed(2) + 'px,0) scale(' + k.toFixed(4) + ') rotate(' + s.rot.toFixed(2) + 'deg)';
    if (sw !== last.swimmer) { swimmer.style.transform = sw; last.swimmer = sw; }

    var tp = poseAt(p), on = ondeAt(p);
    var cle = tp.toFixed(3) + ' ' + on.toFixed(3);
    if (cle !== last.pose) { NG.appliquer(corps, tp, on); last.pose = cle; }

    for (var i = 0; i < chevrons.length; i++) {
      var start = 0.355 + i * 0.008;
      var o = norm(p, start, start + 0.03) * (1 - norm(p, 0.46, 0.52));
      setOpacity(chevrons[i], o, last.chev, i);
    }

    if (!revealed && p >= P_TEXT) { revealed = true; copy.classList.add('is-in'); }

    var off = p > 0.03;
    if (off !== last.cue) { cue.classList.toggle('is-off', off); last.cue = off; }

    var on = done && window.pageYOffset > vh * 0.5;
    if (on !== last.mini) { mini.classList.toggle('is-on', on); last.mini = on; }
    var set = done || p >= P_FIN;
    if (set !== last.settled) { scene.classList.toggle('is-settled', set); last.settled = set; }
  }

  var ticking = false;

  var SEEN_KEY = 'coulee-intro-vue';
  function wasSeen() { try { return sessionStorage.getItem(SEEN_KEY) === '1'; } catch (e) { return false; } }
  function setSeen(v) { try { if (v) sessionStorage.setItem(SEEN_KEY, '1'); else sessionStorage.removeItem(SEEN_KEY); } catch (e) {} }

  function finish(y) {
    done = true;
    setSeen(true);
    var before = scene.offsetHeight;
    scene.classList.add('is-done');
    var target = Math.max(0, y - (before - scene.offsetHeight));
    try { window.scrollTo({ top: target, behavior: 'instant' }); }
    catch (e) { window.scrollTo(0, target); }
    measure();
  }

  function frame() {
    ticking = false;
    var y = window.pageYOffset;
    var p = done ? P_FIN : clamp((y - sceneTop) / track, 0, 1) * P_FIN;
    if (!done && p >= P_FIN) finish(y);
    render(p);
  }
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(frame);
  }

  var skip = document.querySelector('.skip');
  if (skip) skip.addEventListener('click', function () {
    if (!done) { finish(window.pageYOffset); render(P_FIN); }
  });

  function init() {
    window.removeEventListener('scroll', onScroll);
    if (!done && wasSeen()) {
      done = true;
      revealed = true;
      scene.classList.add('is-done');
      copy.classList.add('is-in');
    }
    measure();
    window.addEventListener('scroll', onScroll, { passive: true });
    frame();
  }

  function replay() {
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    setSeen(false);
    revealed = false;
    done = false;
    scene.classList.remove('is-done');
    copy.classList.remove('is-in');
    mini.classList.remove('is-on');
    scene.classList.remove('is-settled');
    last.world = last.swimmer = '';
    last.cue = last.mini = last.settled = null;
    last.pose = '';
    last.chev = [];
    try { window.scrollTo({ top: 0, behavior: 'instant' }); }
    catch (e) { window.scrollTo(0, 0); }
    init();
  }

  var replayLink = document.getElementById('replay');
  if (replayLink) replayLink.addEventListener('click', replay);

  init();
  if (document.fonts) document.fonts.ready.then(function () { measure(); frame(); });

  var resizeId;
  window.addEventListener('resize', function () {
    clearTimeout(resizeId);
    resizeId = setTimeout(function () {
      last.world = last.swimmer = '';
      init();
    }, 120);
  });
})();
