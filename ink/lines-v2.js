/* Focus lines, a small manga camera. 2 looks take turns down the page:
   rings (top, Ink, Panels, download) and long horizontal speed lines that linger (Flow, Share).
   Both redraw by hand about 12 times a second. Rows of cards streak when moved.
   One burst closes in on the download button. */
(function () {
  'use strict';
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var root = document.documentElement, TAU = Math.PI * 2, v2 = true;
  var cv = document.createElement('canvas'), ctx = cv.getContext('2d');
  cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:40';
  document.body.appendChild(cv);
  // the horizontal lines live behind the page; the rings and the burst stay in front
  var front = ctx, under = cv.cloneNode();
  under.style.zIndex = -1;
  document.body.appendChild(under);
  var back = under.getContext('2d');

  var radial = 0, side = 0, burst = null, raf = 0, frame = 0, seed = 1, box = null, hold = 0;
  function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
  function ink() {
    var t = root.dataset.theme;
    return t === 'light' || (!t && matchMedia('(prefers-color-scheme: light)').matches) ? '#000' : '#fff';
  }
  function needle(x0, y0, x1, y1, half) {
    var dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy) || 1, nx = -dy / d * half, ny = dx / d * half;
    ctx.moveTo(x0, y0); ctx.lineTo(x1 + nx, y1 + ny); ctx.lineTo(x1 - nx, y1 - ny); ctx.closePath();
  }
  // lines that close in on (cx, cy); open is how far from the middle they stop
  function focus(cx, cy, open, alpha, count) {
    var w = innerWidth, h = innerHeight, R = Math.hypot(w, h) / 2, far = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy)) * 1.1;
    ctx.globalAlpha = alpha; ctx.beginPath();
    for (var i = 0; i < count; i++) {
      var j = v2 ? rnd() - .5 : 0;
      var a = i / count * TAU + (i % 5) * .011 + j * .02;
      var inner = R * open * (1 + (i * 37 % 29) / 66 + j * .12), s = .004 + (i * 13 % 7) / 1600;
      needle(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner, cx + Math.cos(a) * far, cy + Math.sin(a) * far, far * s);
    }
    ctx.fill();
  }
  // parallel streaks from both ends of a moving row
  function streaks(r, alpha) {
    var top = Math.max(0, r.top), bottom = Math.min(innerHeight, r.bottom);
    ctx.globalAlpha = alpha; ctx.beginPath();
    for (var i = 0; i < 46; i++) {
      var y = top + (i + .5) / 46 * (bottom - top) + (rnd() - .5) * 10, len = r.width * (.14 + rnd() * .42);
      // thinner through the middle of the row, so the cards stay readable
      if (Math.abs((y - top) / (bottom - top) - .5) < .22 && i % 3) continue;
      if (i % 2) needle(r.left + len, y, r.left - 4, y, 1.4 + rnd() * 3.2);
      else needle(r.right - len, y, r.right + 4, y, 1.4 + rnd() * 3.2);
    }
    ctx.fill();
  }
  function sizeUp() {
    var k = Math.min(devicePixelRatio || 1, 2), w = Math.round(innerWidth * k), h = Math.round(innerHeight * k);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    ctx.setTransform(k, 0, 0, k, 0, 0);
    if (under.width !== w || under.height !== h) { under.width = w; under.height = h; }
    back.setTransform(k, 0, 0, k, 0, 0);
  }
  function tick(now) {
    // v1 keeps one drawing while it fades; v2 draws a fresh one every 5th frame, like a hand drawn cycle
    var redraw = frame++ % 5 === 0;
    if (now > hold) { radial *= .88; side *= .95; }
    var b = burst && now - burst.t < 900 ? (now - burst.t) / 900 : null;
    if (b === null) burst = null;
    if (redraw || !v2) seed = v2 ? 1 + (frame * 997) % 90000 : 1;
    var keep = seed;
    sizeUp(); ctx.clearRect(0, 0, innerWidth, innerHeight); ctx.fillStyle = ink();
    if (radial > .02) focus(innerWidth / 2, innerHeight / 2, .66, radial, 130);
    back.clearRect(0, 0, innerWidth, innerHeight);
    if (side > .02) {
      ctx = back; ctx.fillStyle = ink();
      streaks(box ? box.getBoundingClientRect() : { left: 0, right: innerWidth, top: 0, bottom: innerHeight, width: innerWidth }, Math.min(.8, side * 1.35) * (ink() === '#000' ? .24 : 1));
      ctx = front;
    }
    if (b !== null) {
      var r = burst.el.getBoundingClientRect(), ease = 1 - Math.pow(1 - Math.min(1, b * 2.2), 3);
      focus(r.left + r.width / 2, r.top + r.height / 2, .9 - .55 * ease, b < .55 ? .42 : .42 * (1 - b) / .45, 150);
    }
    seed = keep; ctx.globalAlpha = 1;
    if (radial > .02 || side > .02 || burst) raf = requestAnimationFrame(tick);
    else { raf = 0; ctx.clearRect(0, 0, innerWidth, innerHeight); back.clearRect(0, 0, innerWidth, innerHeight); }
  }
  function go() { if (!raf) { frame = 0; raf = requestAnimationFrame(tick); } }

  // which look: count the chapter headings already passed. Top and chapter 1 are version 2,
  // then 1, 2, 1, and the download chapter is 2 again.
  var chapters = document.querySelectorAll('h2.ch');
  function pick() {
    var n = 0;
    [].forEach.call(chapters, function (h) { if (h.getBoundingClientRect().top < innerHeight * .6) n++; });
    var two = n === 0 || n % 2 === 1;
    cv.setAttribute('data-look', two ? '2' : '1');
    return two;
  }

  // down the page: the approved speed lines
  var y = scrollY, t = 0;
  addEventListener('scroll', function () {
    // every scroll counts. A pause is capped at 50 ms, so the first notch after resting is not read as standing still
    var now = performance.now(), d = Math.abs(scrollY - y), v = d / Math.min(50, Math.max(16, now - t));
    if (d < 2) return;
    y = scrollY; t = now;
    var strength = Math.min(.55, .22 + v * .1);
    if (pick()) { radial = Math.max(radial, strength); side = 0; hold = now + 180; }
    else { box = null; radial = 0; side = Math.max(side, Math.min(.6, strength + .08)); hold = now + 600; }
    go();
  }, { passive: true });

  // across a row: only when the visitor moved it, not when a slideshow turns by itself
  var touched = -1e4, lastX = new WeakMap();
  ['pointerdown', 'wheel', 'touchmove', 'keydown'].forEach(function (n) {
    addEventListener(n, function () { touched = performance.now(); }, { passive: true, capture: true });
  });
  document.addEventListener('scroll', function (e) {
    var el = e.target;
    if (!el || el === document) return;
    var was = lastX.has(el) ? lastX.get(el).x : el.scrollLeft, then = lastX.has(el) ? lastX.get(el).t : 0, now = performance.now();
    lastX.set(el, { x: el.scrollLeft, t: now });
    var moved = Math.abs(el.scrollLeft - was);
    if (moved < 6 || now - touched > 1200 || now - then > 200) return;
    box = el; side = Math.max(side, Math.min(.6, moved / Math.max(16, now - then) * .3)); hold = now + 600; go();
  }, { passive: true, capture: true });

  // the end of the page: one burst closes in on the download button, and again when it is pressed
  var badges = document.querySelectorAll('.badge'), last = badges[badges.length - 1];
  function hit(el) { v2 = true; burst = { el: el, t: performance.now() }; go(); }
  // plays on every arrival; it is ready again once the button has fully left the screen
  var ready = true;
  if (last) new IntersectionObserver(function (es) {
    var e = es[es.length - 1];
    if (ready && e.intersectionRatio >= .99) { ready = false; setTimeout(function () { hit(last); }, 250); }
    else if (!e.isIntersecting) ready = true;
  }, { threshold: [0, .99] }).observe(last);
  [].forEach.call(badges, function (b) { b.addEventListener('pointerdown', function () { hit(b); }); });
})();
