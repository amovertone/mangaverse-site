/* Layers lift apart (in #layers) and chapter headings that arrive (h2.ch). Drop-in; placeholder art. */
(function () {
  'use strict';
  var reduce = matchMedia('(prefers-reduced-motion: reduce)');
  var NS = 'http://www.w3.org/2000/svg', TAU = Math.PI * 2;
  var $ = function (id) { return document.getElementById(id); };
  function el(parent, tag, attrs) {
    var e = document.createElementNS(NS, tag), k;
    for (k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  // A G-pen line along a quadratic curve: thin, full, thin. Returns a filled path.
  function taper(x0, y0, cx, cy, x1, y1, w) {
    var a = [], b = [], n = 24, i;
    for (i = 0; i <= n; i++) {
      var k = i / n, m = 1 - k;
      var x = m * m * x0 + 2 * k * m * cx + k * k * x1, y = m * m * y0 + 2 * k * m * cy + k * k * y1;
      var dx = m * (cx - x0) + k * (x1 - cx), dy = m * (cy - y0) + k * (y1 - cy), d = Math.hypot(dx, dy) || 1;
      var r = w / 2 * (.08 + .92 * Math.pow(Math.sin(Math.PI * k), .7));
      a.push((x - dy / d * r).toFixed(1) + ' ' + (y + dx / d * r).toFixed(1));
      b.unshift((x + dy / d * r).toFixed(1) + ' ' + (y - dx / d * r).toFixed(1));
    }
    return 'M' + a.concat(b).join('L') + 'Z';
  }
  function lines(list, w) { return list.map(function (l) { return taper(l[0], l[1], l[2], l[3], l[4], l[5], l[6] || w); }).join(''); }
  function star(cx, cy, r, inner, n) {
    var p = [], i;
    for (i = 0; i < n * 2; i++) { var a = i / (n * 2) * TAU, q = i % 2 ? inner : r * (.8 + .2 * ((i * 7) % 5) / 4); p.push((cx + Math.cos(a) * q).toFixed(1) + ' ' + (cy + Math.sin(a) * q).toFixed(1)); }
    return 'M' + p.join('L') + 'Z';
  }
  // The cat's head, in a 400 x 400 box.
  var HEAD = [[95, 190, 85, 90, 120, 60], [120, 60, 150, 95, 165, 118], [165, 118, 200, 105, 235, 118], [235, 118, 252, 92, 282, 60], [282, 60, 315, 95, 305, 190],
    [305, 190, 335, 300, 200, 330], [200, 330, 65, 300, 95, 190]];
  var FACE = [[130, 195, 155, 172, 180, 196, 11], [220, 196, 245, 172, 270, 195, 11], [186, 232, 200, 246, 214, 232, 9], [200, 242, 190, 268, 170, 258, 6], [200, 242, 210, 268, 230, 258, 6],
    [120, 240, 70, 230, 30, 215, 5], [120, 258, 70, 262, 35, 275, 5], [280, 240, 330, 230, 370, 215, 5], [280, 258, 330, 262, 365, 275, 5]];

  var css = document.createElement('style');
  css.textContent = '.ch.burst{position:relative;isolation:isolate;margin-bottom:2.6rem}\n.ch.burst span{position:relative;text-shadow:0 0 6px var(--deck),0 0 14px var(--deck),0 0 22px var(--deck)}\n.ch.burst svg{position:absolute;pointer-events:none;overflow:visible;fill:var(--strong)}\n.ch.burst .rays{left:50%;top:50%;width:2.6em;height:2.6em;margin:-1.3em 0 0 -1.3em;z-index:-1;opacity:.35}\n.ch.burst .under{left:0;bottom:-.3em;width:min(100%,6em);height:.24em}\n.lx-stage{height:min(78vw,26rem);perspective:1400px;touch-action:pan-y;position:relative;overflow:hidden;background:#fff;border-radius:6px}\n.lx-stage .deck{position:absolute;left:50%;top:50%;width:min(46vw,16rem);aspect-ratio:1;transform-style:preserve-3d}\n.lx-stage svg{position:absolute;inset:0;width:100%;height:100%;border:2px solid var(--signal);background:transparent}\n.lx-stage svg.base{background:transparent}\n.lx-tools{display:flex;flex-direction:column;align-items:center;gap:.5rem;padding:.25rem .5rem .5rem}\n.lx-range{display:flex;align-items:center;gap:.75rem;width:min(100%,22rem);min-height:44px;color:var(--strong)}\n.lx-range input{flex:1;height:44px;accent-color:var(--signal)}\n.lx-chips{display:flex;flex-wrap:wrap;justify-content:center;gap:4px}\n.lx-chips button{min-height:44px;padding:.4rem .8rem;border:1px solid var(--frame-edge);background:var(--steel);color:var(--strong);font:700 .95rem var(--font-label);letter-spacing:.06em;text-transform:uppercase;cursor:pointer}\n.lx-chips button[aria-pressed=true]{background:var(--signal);color:var(--on-signal);border-color:var(--signal)}\n@media (prefers-reduced-motion:no-preference){\n  .ch.burst .rays{opacity:0}\n  .ch.burst.on .rays{animation:lx-burst .9s ease-out forwards}\n  .ch.burst .under{clip-path:inset(0 100% 0 0)}\n  .ch.burst.on .under{clip-path:inset(0 0 0 0);transition:clip-path .45s .15s cubic-bezier(.2,.7,.2,1)}\n}\n@keyframes lx-burst{0%{opacity:0;transform:scale(.3)}40%{opacity:.9;transform:scale(1.15)}100%{opacity:.35;transform:scale(1)}}';
  document.head.appendChild(css);

  /* F. Layers */
  (function () {
    var section = $('layers');
    if (!section) return;
    var figure = section.querySelector('figure'), img = figure.querySelector('img');
    var stage = document.createElement('div'), deck = document.createElement('div'), rx = 14, ry = -44, drag = null;
    var tools = document.createElement('div');
    tools.className = 'lx-tools';
    tools.innerHTML = '<label class="lx-range">Lift <input type="range" min="0" max="100" value="0"></label><div class="lx-chips" role="group" aria-label="Layers"></div>';
    var lift = tools.querySelector('input');
    stage.className = 'lx-stage';
    stage.setAttribute('role', 'img');
    stage.setAttribute('aria-label', 'A drawing of a cat lifting apart into pencil draft, screentone, ink and lettering layers.');
    img.hidden = true;
    figure.appendChild(stage);
    figure.appendChild(tools);
    deck.className = 'deck'; stage.appendChild(deck);
    function layer(name, fill) {
      var s = el(null, 'svg', { viewBox: '0 0 400 400', 'aria-hidden': 'true' });
      fill(s); deck.appendChild(s); return { name: name, svg: s };
    }
    var layers = [
      layer('Paper', function (s) { s.setAttribute('class', 'base'); }),
      // the pencil layer is the one place the app shows color
      layer('Pencil Draft', function (s) {
        el(s, 'path', { d: 'M90 205a110 120 0 1 0 220 0a110 120 0 1 0-220 0M200 70V350M80 195Q200 215 320 195M95 190L112 45L185 130M305 190L290 45L215 130', fill: 'none', stroke: '#4a8fd0', 'stroke-width': 2.5 });
        el(s, 'path', { d: 'M128 196q27-30 54 0M218 196q27-30 54 0M178 232h44', fill: 'none', stroke: '#d0564a', 'stroke-width': 2.5 });
      }),
      layer('Screentone', function (s) {
        var pat = el(el(s, 'defs', {}), 'pattern', { id: 'dots', width: 11, height: 11, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' });
        el(pat, 'circle', { cx: 5.5, cy: 5.5, r: 2.7 });
        el(s, 'path', { d: 'M95 190Q85 90 120 60L165 118Q140 150 95 190ZM305 190Q315 95 282 60L235 118Q260 150 305 190ZM100 255Q130 320 200 328Q270 320 300 255Q200 320 100 255Z', fill: 'url(#dots)' });
      }),
      layer('Ink', function (s) { el(s, 'path', { d: lines(HEAD, 10) + lines(FACE, 8) }); }),
      layer('Lettering', function (s) {
        el(s, 'path', { d: star(315, 70, 75, 55, 12), fill: '#fff', stroke: '#000', 'stroke-width': 4 });
        var t = el(s, 'text', { x: 315, y: 82, 'text-anchor': 'middle', 'font-family': 'Edo SZ, Permanent Marker, cursive', 'font-size': 36 });
        t.textContent = 'NYA';
      })
    ];
    function place() {
      var k = lift.value / 100;
      deck.style.transform = 'translate(-50%,-50%) rotateX(' + rx * k + 'deg) rotateY(' + ry * k + 'deg)';
      layers.forEach(function (l, i) {
        l.svg.style.transform = 'translate3d(' + (2 - i) * stage.clientWidth * .05 * k + 'px,0,' + (i - 2) * stage.clientWidth * .075 * k + 'px)';
        // the paper has no frame: only the 4 drawn layers read as sheets
        l.svg.style.borderColor = i && k > .03 ? '#FFB800' : 'transparent';
        l.svg.style.boxShadow = i && k > .03 ? '0 10px 28px rgba(0,0,0,' + (.1 * k).toFixed(3) + ')' : 'none';
      });
    }
    layers.slice(1).forEach(function (l) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = l.name; b.setAttribute('aria-pressed', 'true');
      b.addEventListener('click', function () {
        var on = b.getAttribute('aria-pressed') !== 'true';
        b.setAttribute('aria-pressed', on); l.svg.style.visibility = on ? '' : 'hidden';
      });
      // pointing at a button picks its sheet out of the stack
      function pick(on) { layers.forEach(function (o) { o.svg.style.opacity = !on || o === l ? '' : '.15'; }); }
      b.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') pick(true); });
      b.addEventListener('pointerleave', function () { pick(false); });
      b.addEventListener('focus', function () { if (b.matches(':focus-visible')) pick(true); });
      b.addEventListener('blur', function () { pick(false); });
      tools.querySelector('.lx-chips').appendChild(b);
    });
    // every visit starts with all 4 layers selected
    function allOn() {
      layers.forEach(function (l) { l.svg.style.visibility = ""; });
      [].forEach.call(tools.querySelectorAll(".lx-chips button"), function (b) { b.setAttribute("aria-pressed", "true"); });
    }
    new IntersectionObserver(function (es) { if (!es[es.length - 1].isIntersecting) allOn(); }).observe(stage);
    lift.addEventListener('input', place);
    // a mouse turns the stack just by moving over the slide; it settles back when it leaves
    var tx = rx, ty = ry, raf = 0;
    function glide() {
      rx += (tx - rx) * .12; ry += (ty - ry) * .12; place();
      raf = Math.abs(tx - rx) + Math.abs(ty - ry) > .1 ? requestAnimationFrame(glide) : 0;
    }
    function aim(x, y) { tx = x; ty = y; if (!raf) raf = requestAnimationFrame(glide); }
    function unit(v) { return Math.max(-1, Math.min(1, v)); }
    section.addEventListener('pointermove', function (e) {
      // held still over the controls, so the buttons do not swing the picture
      if (e.pointerType !== 'mouse' || reduce.matches || tools.contains(e.target)) return;
      var r = stage.getBoundingClientRect();
      var nx = unit((e.clientX - r.left - r.width / 2) / (r.width / 2)), ny = unit((e.clientY - r.top - r.height / 2) / (r.height / 2));
      aim(10 - ny * 24, -18 + nx * 46);
    });
    section.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse' && !reduce.matches) aim(14, -44); });
    // drag stays for a pen
    stage.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'pen') return; drag = [e.clientX, e.clientY, rx, ry]; stage.setPointerCapture(e.pointerId); });
    stage.addEventListener('pointermove', function (e) {
      if (!drag) return;
      ry = Math.max(-60, Math.min(60, drag[3] + (e.clientX - drag[0]) * .3));
      rx = Math.max(-40, Math.min(40, drag[2] - (e.clientY - drag[1]) * .3));
      place();
    });
    stage.addEventListener('pointerup', function () { drag = null; }); stage.addEventListener('pointercancel', function () { drag = null; });
    place();
    function show() { lift.value = 80; place(); }
    if (reduce.matches) return show();
    var touched = false, ready = true, run = 0;
    lift.addEventListener('pointerdown', function () { touched = true; });
    new IntersectionObserver(function (es) {
      var e = es[es.length - 1];
      if (!e.isIntersecting) { ready = true; run++; touched = false; lift.value = 0; place(); return; }
      if (!ready || e.intersectionRatio < .6) return;
      ready = false;
      var t0 = performance.now(), mine = ++run;
      (function go(now) {
        var k = Math.max(0, Math.min(1, (now - t0 - 300) / 1100));
        if (touched || mine !== run) return;
        lift.value = 80 * (1 - Math.pow(1 - k, 3)); place();
        if (k < 1) requestAnimationFrame(go);
      })(t0);
    }, { threshold: [0, .6] }).observe(stage);
  })();

  /* J. Headings */
  (function () {
    var heads = [].slice.call(document.querySelectorAll('h2.ch'));
    heads.forEach(function (h, n) {
      h.classList.add('burst');
      var rays = el(null, 'svg', { 'class': 'rays', viewBox: '-100 -100 200 200', 'aria-hidden': 'true' }), d = '', i;
      for (i = 0; i < 64; i++) {
        var a = i / 64 * TAU + (i % 3) * .02, from = 46 + ((i * 37 + n * 11) % 23), w = .012 + ((i * 13) % 7) / 500;
        d += 'M' + (Math.cos(a) * from) + ' ' + (Math.sin(a) * from) + 'L' + (Math.cos(a - w) * 100) + ' ' + (Math.sin(a - w) * 100) + 'L' + (Math.cos(a + w) * 100) + ' ' + (Math.sin(a + w) * 100) + 'Z';
      }
      el(rays, 'path', { d: d });
      h.querySelector('span').appendChild(rays);
      var under = el(null, 'svg', { 'class': 'under', viewBox: '0 0 400 20', preserveAspectRatio: 'none', 'aria-hidden': 'true' });
      el(under, 'path', { d: taper(2, 14, 180, 4, 398, 9, 11) });
      h.appendChild(under);
    });
    // plays every time a heading comes back, ready again once it has fully left
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.intersectionRatio >= .9) e.target.classList.add('on'); else if (!e.isIntersecting) e.target.classList.remove('on'); }); }, { threshold: [0, .9] });
    heads.forEach(function (h) { io.observe(h); });
  })();
})();
