/* Drop-in for .hero h1.brush. The title brushed on in its own face. Each letter is the real Edo SZ glyph, uncovered by a
   brush that travels hand-placed stroke paths (fractions of the letter's ink box). */
(function () {
  'use strict';
  var h1 = document.querySelector('.hero h1.brush');
  var done = function () { document.documentElement.classList.remove('bt'); };
  if (!h1 || !h1.querySelector('.ink')) return done();
  var reduce = matchMedia('(prefers-reduced-motion: reduce)');
  var STROKES = {
    M: [[[.27,.02],[.17,.5],[.08,1]], [[.31,.04],[.5,.68],[.84,.02]], [[.9,.04],[.82,.55],[.77,1]]],
    a: [[[.54,0],[.34,.42],[.1,.88]], [[.57,0],[.72,.5],[.84,1]], [[.26,.62],[.6,.52],[.98,.42]]],
    n: [[[.27,0],[.15,.5],[.08,.92]], [[.3,.02],[.66,.96]], [[.9,0],[.76,.5],[.66,1]]],
    g: [[[.74,.13],[.45,.07],[.16,.3],[.11,.62],[.3,.86],[.56,.86]], [[.99,.38],[.44,.53]], [[.74,.48],[.6,1]]],
    V: [[[.08,0],[.24,.45],[.28,1]], [[.3,.98],[.62,.55],[.96,.18]]],
    e: [[[.26,0],[.14,.5],[.08,1]], [[.22,.06],[1,.08]], [[.22,.47],[.95,.4]], [[.06,.92],[.98,.8]]],
    r: [[[.28,.02],[.18,.5],[.08,.88]], [[.1,.12],[.56,.05],[.82,.22],[.64,.44],[.26,.55]], [[.34,.52],[.64,.74],[.95,1]]],
    s: [[[.98,.14],[.56,.08],[.14,.38],[.62,.54],[.86,.68],[.62,.88],[.05,.9]]],
    I: [[[.8,0],[.52,.5],[.3,1]]],
    k: [[[.3,.03],[.2,.5],[.1,.86]], [[1,.06],[.62,.34],[.3,.56]], [[.4,.46],[.82,.98]]],
    '-': [[[0,.4],[.5,.55],[1,.45]]],
    ':': [[[.45,.06],[.55,.24]], [[.45,.76],[.55,.94]]]
  };
  var cv, ctx, raf, jobs, style = 'fude', drops = [];

  function glyphs() {
    var list = [];
    h1.querySelectorAll('.bt-w').forEach(function (w) {
      var color = getComputedStyle(w).color, node = w.firstChild, i, range = document.createRange();
      var base = document.createElement('i'); base.style.cssText = 'display:inline-block;height:0;width:0';
      w.appendChild(base);
      var by = base.getBoundingClientRect().top; w.removeChild(base);
      for (i = 0; i < node.length; i++) {
        range.setStart(node, i); range.setEnd(node, i + 1);
        list.push({ ch: node.data[i], x: range.getBoundingClientRect().left, y: by, color: color });
      }
    });
    return list;
  }

  function build() {
    cancelAnimationFrame(raf);
    h1.classList.remove('bt-drawing');
    if (cv) cv.remove();
    var box = h1.getBoundingClientRect(), pad = 30, dpr = Math.min(devicePixelRatio || 1, 2);
    var fs = parseFloat(getComputedStyle(h1).fontSize), font = fs + 'px "Edo SZ","Permanent Marker",cursive';
    var list = glyphs();
    cv = document.createElement('canvas');
    cv.setAttribute('aria-hidden', 'true');
    cv.width = (box.width + pad * 2) * dpr; cv.height = (box.height + pad * 2) * dpr;
    cv.style.cssText = 'left:' + -pad + 'px;top:' + -pad + 'px;width:' + (box.width + pad * 2) + 'px;height:' + (box.height + pad * 2) + 'px';
    h1.appendChild(cv);
    ctx = cv.getContext('2d'); ctx.scale(dpr, dpr);
    var t = 120;
    jobs = []; drops = [];
    list.forEach(function (g) {
      var m = document.createElement('canvas').getContext('2d'); m.font = font;
      var mt = m.measureText(g.ch);
      var bx = -mt.actualBoundingBoxLeft, bw = mt.actualBoundingBoxRight - bx, by = -mt.actualBoundingBoxAscent, bh = mt.actualBoundingBoxDescent - by;
      var margin = Math.ceil(fs * .2), W = bw + margin * 2, H = bh + margin * 2;
      var make = function () { var c = document.createElement('canvas'); c.width = Math.ceil(W * dpr); c.height = Math.ceil(H * dpr); var x = c.getContext('2d'); x.scale(dpr, dpr); return x; };
      var job = { W: W, H: H, x: g.x - box.left + pad + bx - margin, y: g.y - box.top + pad + by - margin,
        glyph: make(), mask: make(), out: make(), strokes: [], t0: t };
      var q = job.glyph; q.font = font; q.fillStyle = g.color; q.fillText(g.ch, margin - bx, margin - by);
      (STROKES[g.ch] || []).forEach(function (s) {
        var pts = s.map(function (p) { return [margin + p[0] * bw, margin + p[1] * bh]; }), len = 0, i;
        for (i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        var dur = 45 + len / fs * 85;
        job.strokes.push({ pts: pts, len: len, t0: t, dur: dur, done: 0,
          r: g.ch === ':' ? bw * .85 : g.ch === '-' ? bh * .75 : fs * (g.ch === 'I' ? .2 : .14),
          bristles: Array.from({ length: 11 }, function (_, k) { return { o: (k / 10 - .5) * 2, w: .14 + Math.random() * .12 }; }) });
        t += dur * .62;
      });
      job.end = t + 100; t += 10;
      jobs.push(job);
    });
    h1.classList.add('bt-drawing');
  }

  function at(s, d) {
    var p = s.pts, i, seg;
    for (i = 1; i < p.length; i++) {
      seg = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
      if (d <= seg || i === p.length - 1) {
        var k = seg ? Math.min(d / seg, 1) : 0;
        return { x: p[i - 1][0] + (p[i][0] - p[i - 1][0]) * k, y: p[i - 1][1] + (p[i][1] - p[i - 1][1]) * k,
          nx: -(p[i][1] - p[i - 1][1]) / (seg || 1), ny: (p[i][0] - p[i - 1][0]) / (seg || 1) };
      }
      d -= seg;
    }
  }

  function lay(job, s, to) {
    var m = job.mask, step = 1.5, d, u, q, r;
    m.fillStyle = m.strokeStyle = '#000';
    for (d = s.done; d <= to; d += step) {
      u = s.len ? d / s.len : 1; q = at(s, d);
      // lands, swells, lifts: the width profile of a brush stroke
      r = s.r * (style === 'pen' ? .9 : .7 + .5 * Math.sin(Math.PI * Math.min(u * .9 + .08, 1)));
      if (style === 'dry') {
        s.bristles.forEach(function (b) {
          m.beginPath(); m.arc(q.x + q.nx * b.o * r, q.y + q.ny * b.o * r, r * b.w, 0, 7); m.fill();
        });
      } else if (style === 'pen') {
        m.beginPath(); m.ellipse(q.x, q.y, r, r * .55, -.8, 0, 7); m.fill();
      } else {
        m.beginPath(); m.arc(q.x, q.y, r, 0, 7); m.fill();
      }
      s.head = q;
    }
    s.done = d;
  }

  function draw(job, full) {
    var o = job.out;
    o.globalCompositeOperation = 'source-over'; o.clearRect(0, 0, job.W, job.H);
    o.drawImage(job.glyph.canvas, 0, 0, job.W, job.H);
    if (full < 1) {
      // destination-in: keep only the glyph under the brush; the rest of the glyph fades in last
      var mm = o.canvas, keep = job.tmp || (job.tmp = document.createElement('canvas'));
      keep.width = mm.width; keep.height = mm.height;
      var k = keep.getContext('2d');
      k.drawImage(job.mask.canvas, 0, 0);
      k.globalAlpha = full; k.fillRect(0, 0, keep.width, keep.height);
      o.globalCompositeOperation = 'destination-in'; o.drawImage(keep, 0, 0, job.W, job.H);
    }
    ctx.drawImage(o.canvas, job.x, job.y, job.W, job.H);
  }

  function run() {
    var start = performance.now();
    (function frame(now) {
      var t = now - start, live = false;
      ctx.clearRect(0, 0, cv.width, cv.height);
      jobs.forEach(function (job) {
        var head = null;
        job.strokes.forEach(function (s) {
          var u = Math.max(0, Math.min((t - s.t0) / s.dur, 1));
          if (u > 0 && s.done <= s.len) lay(job, s, s.len * (1 - Math.pow(1 - u, 2.2)));
          if (u > 0 && u < 1) head = s.head;
          if (u === 1 && !s.flicked) {
            s.flicked = true;
            var q = at(s, s.len);
            for (var i = 0; i < 2; i++) drops.push({ x: job.x + q.x + (Math.random() - .5) * s.r * 2.6, y: job.y + q.y + (Math.random() - .3) * s.r * 2, r: .8 + Math.random() * 2.2, t: t, c: job.glyph.fillStyle });
          }
        });
        if (t < job.end + 200) live = true;
        if (t > job.t0) draw(job, Math.max(0, Math.min((t - job.end) / 200, 1)));
        if (head) { ctx.fillStyle = job.glyph.fillStyle; ctx.beginPath(); ctx.ellipse(job.x + head.x, job.y + head.y, 5, 8, -.7, 0, 7); ctx.fill(); }
      });
      drops.forEach(function (d) {
        var a = 1 - (t - d.t) / 700;
        if (a <= 0) return;
        live = true; ctx.globalAlpha = a; ctx.fillStyle = d.c; ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
      });
      if (live) raf = requestAnimationFrame(frame);
      else { cv.remove(); h1.classList.remove('bt-drawing'); } // hand back to real text, so light/dark still applies
    })(start);
  }

  function play() {
    if (reduce.matches) return;
    build(); run();
  }

  if (reduce.matches) return done();
  var css = document.createElement('style');
  css.textContent = '.hero h1.brush{position:relative}.hero h1 .bt-w{display:inline-block;white-space:nowrap}' +
    '.hero h1.bt-drawing .bt-w{color:transparent}.hero h1 canvas{position:absolute;pointer-events:none}';
  document.head.appendChild(css);
  var ink = h1.querySelector('.ink').textContent, name = h1.textContent.slice(0, h1.textContent.lastIndexOf(ink)).trim();
  h1.setAttribute('aria-label', name + ' ' + ink);
  h1.innerHTML = '<span class="bt-w"></span> <span class="bt-w ink"></span>';
  h1.children[0].textContent = name; h1.children[1].textContent = ink;
  h1.classList.add('bt-drawing');
  done();
  Promise.all([document.fonts.load('100px "Edo SZ"'), document.fonts.load('100px "Permanent Marker"', ':')])
    .then(play, function () { h1.classList.remove('bt-drawing'); });
  h1.addEventListener('click', play);
  var w = innerWidth;
  addEventListener('resize', function () { if (innerWidth !== w) { w = innerWidth; cancelAnimationFrame(raf); h1.classList.remove('bt-drawing'); if (cv) cv.remove(); } });
})();
