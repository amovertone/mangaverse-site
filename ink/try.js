/* Try a pen: a small demo of two Manga-Verse: Ink pens (Outline and Trace) plus a plain pen.
   It is a demo that looks and feels close to the app, not the same as the app.
   Everything runs in this page. A picture you choose is read in your browser and is never sent anywhere:
   no network calls, no storage. No libraries. */
(function () {
  'use strict';
  var host = document.querySelector('[data-try]');
  if (!host) return;
  var TPL = `  <div class="demo">
    <form class="controls" autocomplete="off">
    <div class="bar">
      <fieldset>
        <legend>Picture</legend>
        <div class="row">
          <button type="button" id="sample" class="btn">Use sample</button>
          <label class="btn filebtn" for="file">Upload</label>
          <input type="file" id="file" accept="image/*">
        </div>
      </fieldset>

      <fieldset class="g-pen">
        <legend>Pen</legend>
        <div class="chips">
          <label class="chip"><input type="radio" name="pen" value="outline" checked><span>Outline</span></label>
          <label class="chip"><input type="radio" name="pen" value="trace"><span>Trace</span></label>
          <label class="chip"><input type="radio" name="pen" value="plain"><span>Pen</span></label>
        </div>
      </fieldset>

      <fieldset id="k-outline">
        <legend>Reach</legend>
        <div class="chips">
          <label class="chip"><input type="radio" name="ko" value="fine" checked><span>Fine</span></label>
          <label class="chip"><input type="radio" name="ko" value="wide"><span>Wide</span></label>
        </div>
      </fieldset>

      <fieldset id="k-trace" hidden>
        <legend>Hatch</legend>
        <div class="chips">
          <label class="chip"><input type="radio" name="kt" value="single" checked><span>Single</span></label>
          <label class="chip"><input type="radio" name="kt" value="cross"><span>Cross</span></label>
        </div>
      </fieldset>

      <fieldset id="k-press">
        <legend>Press</legend>
        <div class="chips">
          <label class="chip"><input type="radio" name="press" value="light" checked><span>Light</span></label>
          <label class="chip"><input type="radio" name="press" value="firm"><span>Firm</span></label>
        </div>
      </fieldset>

      <fieldset class="g-act">
        <legend>Actions</legend>
        <div class="row">
          <button type="button" id="sweep" class="btn">Sweep</button>
          <button type="button" id="clear" class="btn">Clear</button>
          <button type="button" id="save" class="btn">Save</button>
        </div>
      </fieldset>
      <button type="button" id="more" class="more" aria-expanded="false"><span class="mt">More</span><b aria-hidden="true">+</b></button>
    </div>
    <div class="foot">
      <label class="check"><input type="checkbox" id="show" checked><span>Show the picture under the ink</span></label>
      <p id="status" class="status" role="status" aria-live="polite">Loading the sample picture.</p>
      <p id="penhelp" class="small penhelp"></p>
    </div>
    </form>

    <div class="stagecol">
      <div id="stage" class="stage" tabindex="0" role="group" aria-label="Drawing area. Draw with a mouse, finger or pen. With the keyboard, use the arrow keys to move the pen, Space to put it down or lift it, and Escape to lift it.">
        <canvas id="pic" aria-hidden="true"></canvas>
        <canvas id="ink" aria-hidden="true"></canvas>
        <div id="ring" class="ring" aria-hidden="true"></div>
      </div>
      <div class="notes">
        <p id="credit" class="small">Sample: detail, Susano-o no Mikoto Killing the Eight-headed Dragon, Torii Kiyomasu II, 1748. Public domain.</p>
        <p class="small">Your picture stays in your browser. It is never uploaded or sent anywhere.</p>
        <p id="presshint" class="small">With a pen that reports pressure, the pen's own pressure is used.</p>
      </div>
    </div>
  </div>`;

  function start() {
    host.innerHTML = TPL;
  var $ = function (id) { return document.getElementById(id); };
  var moreBtn = $('more');
  moreBtn.addEventListener('click', function () {
    var open = host.querySelector('.demo').classList.toggle('open');
    moreBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    moreBtn.querySelector('.mt').textContent = open ? 'Less' : 'More';
    moreBtn.querySelector('b').textContent = open ? '\u2212' : '+';
  });
  var stage = $('stage'), picC = $('pic'), inkC = $('ink'), ring = $('ring'), stat = $('status');
  var pctx = picC.getContext('2d'), ictx = inkC.getContext('2d');
  var MAXSIDE = 960, MAXFILE = 30e6, MAXPIX = 40e6;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  var W = 0, H = 0, U = 1;            // working size of the picture; U is one "unit" (W / 700)
  var F = null;                        // the picture's maps, null until read
  var pen = 'outline', kO = 'fine', kT = 'single', press = 'light', penSeen = false;
  var token = 0;                       // changes when a new picture loads or Clear is pressed (stops a sweep)

  function say(t) { stat.textContent = t; }

  /* ---------- reading the picture ---------- */

  // Box blur, radius r, edge clamped, separable.
  function blur(src, w, h, r) {
    var n = w * h, tmp = new Float32Array(n), out = new Float32Array(n), x, y, i, s, k = 2 * r + 1;
    for (y = 0; y < h; y++) {
      var row = y * w; s = 0;
      for (i = -r; i <= r; i++) s += src[row + Math.min(w - 1, Math.max(0, i))];
      for (x = 0; x < w; x++) {
        tmp[row + x] = s / k;
        s += src[row + Math.min(w - 1, x + r + 1)] - src[row + Math.max(0, x - r)];
      }
    }
    for (x = 0; x < w; x++) {
      s = 0;
      for (i = -r; i <= r; i++) s += tmp[Math.min(h - 1, Math.max(0, i)) * w + x];
      for (y = 0; y < h; y++) {
        out[y * w + x] = s / k;
        s += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x];
      }
    }
    return out;
  }

  function analyze(d, w, h) {
    var n = w * h, g = new Float32Array(n), i, x, y, p;
    for (i = 0; i < n; i++) g[i] = 1 - (0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]) / 255;
    var b = blur(g, w, h, 1);
    var gx = new Float32Array(n), gy = new Float32Array(n), m = new Float32Array(n), mmax = 1e-6;
    for (y = 1; y < h - 1; y++) for (x = 1; x < w - 1; x++) {
      p = y * w + x;
      var sx = -b[p - w - 1] - 2 * b[p - 1] - b[p + w - 1] + b[p - w + 1] + 2 * b[p + 1] + b[p + w + 1];
      var sy = -b[p - w - 1] - 2 * b[p - w] - b[p - w + 1] + b[p + w - 1] + 2 * b[p + w] + b[p + w + 1];
      gx[p] = sx; gy[p] = sy; m[p] = Math.sqrt(sx * sx + sy * sy);
      if (m[p] > mmax) mmax = m[p];
    }
    // The 98th percentile of the gradient is "a strong edge" (so one speck cannot dim every other edge).
    var hist = new Uint32Array(256), cut = n * 0.02, acc = 0, q = 255;
    for (i = 0; i < n; i++) hist[Math.min(255, (m[i] / mmax * 255) | 0)]++;
    for (q = 255; q > 0; q--) { acc += hist[q]; if (acc > cut) break; }
    var norm = Math.max(mmax * (q + 1) / 256, 0.05);

    // Outline: one-pixel edge points (non-maximum suppression along the gradient).
    var keep = new Uint8Array(n), np = 0, margin = 4;
    for (y = margin; y < h - margin; y++) for (x = margin; x < w - margin; x++) {
      p = y * w + x;
      var l = m[p];
      if (l / norm < 0.12) continue;
      var ux = gx[p] / l, uy = gy[p] / l, o = Math.round(uy) * w + Math.round(ux);
      if (l < m[p + o] || l < m[p - o]) continue;
      keep[p] = 1; np++;
    }
    var xs = [], ys = [], ss = [], txs = [], tys = [], c, j;
    for (y = margin; y < h - margin; y++) for (x = margin; x < w - margin; x++) {
      p = y * w + x;
      if (!keep[p]) continue;
      c = 0;   // a point with too few neighbors is a speck
      for (j = -2; j <= 2; j++) for (i = -2; i <= 2; i++) c += keep[(y + j) * w + x + i];
      if (c < 5) continue;
      var l2 = m[p];
      xs.push(x); ys.push(y); ss.push(Math.min(1, l2 / norm)); txs.push(-gy[p] / l2); tys.push(gx[p] / l2);
    }
    var N = xs.length, cs = 16, gw = Math.ceil(w / cs), gh = Math.ceil(h / cs);
    var start = new Int32Array(gw * gh + 1), items = new Int32Array(N), cell = new Int32Array(N);
    for (i = 0; i < N; i++) { cell[i] = ((ys[i] / cs) | 0) * gw + ((xs[i] / cs) | 0); start[cell[i] + 1]++; }
    for (i = 0; i < gw * gh; i++) start[i + 1] += start[i];
    var fill = start.slice(0, gw * gh);
    for (i = 0; i < N; i++) items[fill[cell[i]]++] = i;

    // Trace: darkness, and the way edges run (from the structure tensor), blended over a few pixels.
    var jxx = new Float32Array(n), jyy = new Float32Array(n), jxy = new Float32Array(n);
    for (i = 0; i < n; i++) { jxx[i] = gx[i] * gx[i]; jyy[i] = gy[i] * gy[i]; jxy[i] = gx[i] * gy[i]; }
    jxx = blur(jxx, w, h, 3); jyy = blur(jyy, w, h, 3); jxy = blur(jxy, w, h, 3);
    var dk = blur(g, w, h, 2);
    // Paper is not pure white in a scan: treat the lightest tenth as blank, so white stays white.
    var dh = new Uint32Array(256), pl = 0;
    for (i = 0; i < n; i++) dh[Math.min(255, (dk[i] * 255) | 0)]++;
    for (acc = 0, q = 0; q < 255; q++) { acc += dh[q]; if (acc > n * 0.1) break; }
    pl = Math.min(0.35, q / 255 + 0.05);
    for (i = 0; i < n; i++) dk[i] = Math.max(0, (dk[i] - pl) / (1 - pl));
    var tdx = new Float32Array(n), tdy = new Float32Array(n), fol = new Uint8Array(n);
    for (i = 0; i < n; i++) {
      var a = jxx[i], bb = jyy[i], cc = jxy[i], tr = a + bb + 1e-9;
      var th = 0.5 * Math.atan2(2 * cc, a - bb);            // the way the picture gets darker
      tdx[i] = -Math.sin(th); tdy[i] = Math.cos(th);        // the way an edge runs
      var coh = Math.sqrt((a - bb) * (a - bb) + 4 * cc * cc) / tr;
      if (coh * Math.min(1, Math.sqrt(tr) / norm) >= 0.3) fol[i] = 1;
    }
    var sc = 3.7 * U, cols = Math.ceil(w / sc) + 2, rows = Math.ceil(h / sc) + 2;
    return {
      w: w, h: h, dk: dk, tdx: tdx, tdy: tdy, fol: fol,
      px: Float32Array.from(xs), py: Float32Array.from(ys), ps: Float32Array.from(ss),
      ptx: Float32Array.from(txs), pty: Float32Array.from(tys),
      cs: cs, gw: gw, gh: gh, start: start, items: items, N: N,
      laid: new Uint8Array(N),
      sc: sc, cols: cols, rows: rows, seed: [new Uint8Array(cols * rows), new Uint8Array(cols * rows)]
    };
  }

  /* ---------- the ink queue (drawn once a frame, in batches by line width) ---------- */

  var Q = [], queued = 0, raf = 0, CAP = 26000;
  function seg(x1, y1, x2, y2, w) {
    var k = Math.min(60, Math.max(3, Math.round(w * 5)));
    (Q[k] || (Q[k] = { a: [], o: 0 })).a.push(x1, y1, x2, y2);
    queued++;
    if (!raf) raf = requestAnimationFrame(flush);
  }
  function flush(all) {
    raf = 0;
    var left = all === true ? 1e9 : CAP, k, q, take, i, e;
    ictx.lineCap = 'round'; ictx.strokeStyle = '#111';
    for (k = 1; k < Q.length && left > 0; k++) {
      q = Q[k]; if (!q) continue;
      take = Math.min((q.a.length - q.o) / 4, left); if (take <= 0) continue;
      ictx.lineWidth = k / 5; ictx.beginPath();
      e = q.o + take * 4;
      for (i = q.o; i < e; i += 4) { ictx.moveTo(q.a[i], q.a[i + 1]); ictx.lineTo(q.a[i + 2], q.a[i + 3]); }
      ictx.stroke();
      q.o = e; left -= take; queued -= take;
      if (q.o >= q.a.length) { q.a.length = 0; q.o = 0; }
    }
    if (queued > 0) raf = requestAnimationFrame(flush);
  }
  function dropQueue() { Q = []; queued = 0; }

  /* ---------- the pens ---------- */

  function smooth(t) { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }

  // Outline: ink only on the picture's edges near the pen. Strong edges heavier; light press takes strong edges only.
  function outlineReach() { return (kO === 'fine' ? 14 : 46) * U; }
  function outlineAt(x, y, pr) {
    var R = outlineReach(), maxW = (kO === 'fine' ? 1.5 : 3.4) * U, thr = 0.6 * Math.max(1 - pr / 0.55, 0);
    var c0 = Math.max(0, ((x - R) / F.cs) | 0), c1 = Math.min(F.gw - 1, ((x + R) / F.cs) | 0);
    var r0 = Math.max(0, ((y - R) / F.cs) | 0), r1 = Math.min(F.gh - 1, ((y + R) / F.cs) | 0);
    var cx, cy, t, k, dx, dy, d, fall, s, wl, step, hl = 1.7 * U;
    for (cy = r0; cy <= r1; cy++) for (cx = c0; cx <= c1; cx++) {
      var ci = cy * F.gw + cx;
      for (t = F.start[ci]; t < F.start[ci + 1]; t++) {
        k = F.items[t]; s = F.ps[k];
        if (s < thr) continue;
        dx = F.px[k] - x; dy = F.py[k] - y; d = Math.sqrt(dx * dx + dy * dy);
        if (d >= R) continue;
        fall = d <= 0.55 * R ? 1 : smooth((R - d) / (0.45 * R));
        wl = maxW * (0.3 + 0.7 * pr) * fall * (0.5 + 0.5 * s);
        step = Math.ceil(wl / maxW * 12);
        if (step < 2 || F.laid[k] >= step) continue;
        F.laid[k] = step;
        seg(F.px[k] - F.ptx[k] * hl, F.py[k] - F.pty[k] * hl, F.px[k] + F.ptx[k] * hl, F.py[k] + F.pty[k] * hl, Math.max(0.7, wl));
      }
    }
  }

  // Trace: hatch lines belong to the page; the pen only reveals them where it passes.
  function traceReach() { return 42 * U; }
  function frac(v) { return v - Math.floor(v); }
  function hatchLine(sx, sy, pr, set) {
    var w = F.w, h = F.h, Ls = 9 * U, stp = 0.9 * U, nh = Math.round(Ls / 2 / stp);
    var k0 = Math.round(sy) * w + Math.round(sx);
    var follow = F.fol[k0] === 1, bx = 0.7071, by = -0.7071;
    if (follow) { bx = F.tdx[k0]; by = F.tdy[k0]; }
    if (set === 1) { var ca = 0.5, sa = 0.8660254; var tx = bx * ca - by * sa; by = bx * sa + by * ca; bx = tx; }
    var pts = [], side, n, x, y, dx, dy, turn, k, ox, oy, half;
    for (side = 1; side >= -1; side -= 2) {
      x = sx; y = sy; dx = bx * side; dy = by * side; turn = 0; half = [];
      for (n = 0; n < nh; n++) {
        k = Math.round(y) * w + Math.round(x);
        if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1 || F.dk[k] < 0.05) break;
        if (follow && F.fol[k]) {
          ox = F.tdx[k]; oy = F.tdy[k];
          if (set === 1) { var t2 = ox * 0.5 - oy * 0.8660254; oy = ox * 0.8660254 + oy * 0.5; ox = t2; }
          if (ox * dx + oy * dy < 0) { ox = -ox; oy = -oy; }
          turn += Math.acos(Math.min(1, ox * dx + oy * dy));
          if (turn > 0.9) break;
          dx = ox; dy = oy;
        }
        x += dx * stp; y += dy * stp; half.push(x, y);
      }
      if (side === 1) { pts = half; pts.unshift(sx, sy); } else {
        var rev = [], i;
        for (i = half.length - 2; i >= 0; i -= 2) rev.push(half[i], half[i + 1]);
        pts = rev.concat(pts);
      }
    }
    var m = pts.length / 2 - 1; if (m < 2) return;
    var wmax = 1.35 * U * (0.55 + 0.45 * pr), i2, t, ww;
    for (i2 = 0; i2 < m; i2++) {
      t = (i2 + 0.5) / m;
      ww = wmax * Math.min(1, 0.35 + t * 3.5) * (1 - Math.pow(t, 2.2));
      if (ww < 0.5) ww = 0.5;
      seg(pts[i2 * 2], pts[i2 * 2 + 1], pts[i2 * 2 + 2], pts[i2 * 2 + 3], ww);
    }
  }
  function traceAt(x, y, pr) {
    var R = traceReach(), S = F.sc, sets = kT === 'cross' ? 2 : 1, set, i, j, i0, i1, j0, j1, sx, sy, id, r, dkv, eff, dx, dy;
    var gain = 0.55 + 0.45 * pr;
    for (set = 0; set < sets; set++) {
      var off = set ? 0.5 : 0.25;
      i0 = Math.max(0, Math.floor((x - R) / S - off)); i1 = Math.min(F.cols - 1, Math.ceil((x + R) / S - off));
      j0 = Math.max(0, Math.floor((y - R) / S - off)); j1 = Math.min(F.rows - 1, Math.ceil((y + R) / S - off));
      for (j = j0; j <= j1; j++) for (i = i0; i <= i1; i++) {
        id = j * F.cols + i;
        if (F.seed[set][id]) continue;
        sx = (i + off) * S; sy = (j + off) * S;
        if (sx < 1 || sy < 1 || sx >= F.w - 1 || sy >= F.h - 1) continue;
        dx = sx - x; dy = sy - y;
        if (dx * dx + dy * dy > R * R * (0.6 + 0.4 * frac(i * 0.318 + j * 0.771 + set * 0.2))) continue;
        dkv = F.dk[Math.round(sy) * F.w + Math.round(sx)];
        if (dkv < 0.08 || (set === 1 && dkv < 0.45)) continue;
        r = frac(i * 0.7548776662 + j * 0.5698402910 + set * 0.31);
        eff = dkv * gain;
        if (eff < 0.04 + 0.9 * r) continue;
        F.seed[set][id] = 1;
        hatchLine(sx, sy, pr, set);
      }
    }
  }

  var last = null;                     // the pen's last place in this stroke
  function applyAt(x, y, pr) {
    if (pen === 'outline') outlineAt(x, y, pr);
    else if (pen === 'trace') traceAt(x, y, pr);
  }
  function stepLen() { return pen === 'outline' ? outlineReach() * 0.3 : pen === 'trace' ? traceReach() * 0.2 : 1.5 * U; }
  function addPoint(x, y, pr) {
    if (!F) return;
    if (pen === 'plain') {
      var w = (0.7 + 2.8 * pr) * U;
      if (last) seg(last.x, last.y, x, y, w); else seg(x, y, x + 0.01, y, w);
    } else if (last) {
      var dx = x - last.x, dy = y - last.y, d = Math.sqrt(dx * dx + dy * dy), n = Math.max(1, Math.ceil(d / stepLen())), i;
      for (i = 1; i <= n; i++) applyAt(last.x + dx * i / n, last.y + dy * i / n, pr);
    } else applyAt(x, y, pr);
    last = { x: x, y: y };
  }

  /* ---------- pointer, pen and touch ---------- */

  function pressure(e) {
    if (e.pointerType === 'pen') {
      if (!penSeen) { penSeen = true; pressUI(); }
      return e.pressure > 0 ? e.pressure : 0.5;
    }
    return press === 'firm' ? 0.85 : 0.3;
  }
  function toPic(cx, cy) {
    var r = inkC.getBoundingClientRect();
    return { x: (cx - r.left) * W / r.width, y: (cy - r.top) * H / r.height };
  }
  var drawing = false;
  stage.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (!F) { say('The picture is still being read. One moment.'); return; }
    e.preventDefault();
    ring.className = 'ring';
    try { stage.setPointerCapture(e.pointerId); } catch (x) { }
    drawing = true; last = null; kdown = false;
    var p = toPic(e.clientX, e.clientY); addPoint(p.x, p.y, pressure(e));
  });
  stage.addEventListener('pointermove', function (e) {
    if (!drawing) return;
    e.preventDefault();
    var list = e.getCoalescedEvents ? e.getCoalescedEvents() : null;
    if (!list || !list.length) list = [e];
    for (var i = 0; i < list.length; i++) {
      var p = toPic(list[i].clientX, list[i].clientY); addPoint(p.x, p.y, pressure(e));
    }
  });
  function up() { drawing = false; last = null; }
  stage.addEventListener('pointerup', up);
  stage.addEventListener('pointercancel', up);
  stage.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  /* ---------- keyboard: a pen you steer with the arrow keys ---------- */

  var kx = 0, ky = 0, kdown = false, kmoved = false;
  function ringTo() {
    ring.style.left = (kx / W * 100) + '%'; ring.style.top = (ky / H * 100) + '%';
    ring.className = 'ring on' + (kdown ? ' down' : '');
  }
  stage.addEventListener('keydown', function (e) {
    if (!F) return;
    var k = e.key, st = (e.shiftKey ? 24 : 6) * U, moved = false;
    if (k === 'ArrowLeft') { kx -= st; moved = true; } else if (k === 'ArrowRight') { kx += st; moved = true; }
    else if (k === 'ArrowUp') { ky -= st; moved = true; } else if (k === 'ArrowDown') { ky += st; moved = true; }
    else if (k === ' ' || k === 'Enter') {
      e.preventDefault(); kdown = !kdown; last = null;
      say(kdown ? 'Pen down. Use the arrow keys to draw.' : 'Pen up.');
      if (kdown) addPoint(kx, ky, press === 'firm' ? 0.85 : 0.3);
      ringTo(); return;
    } else if (k === 'Escape') { if (kdown) { kdown = false; last = null; say('Pen up.'); ringTo(); } return; }
    else return;
    e.preventDefault();
    if (!kmoved) { kmoved = true; kx = Math.min(W, Math.max(0, kx)); ky = Math.min(H, Math.max(0, ky)); }
    kx = Math.min(W, Math.max(0, kx)); ky = Math.min(H, Math.max(0, ky));
    if (moved && kdown) addPoint(kx, ky, press === 'firm' ? 0.85 : 0.3);
    ringTo();
  });
  stage.addEventListener('focus', function () { if (!kmoved) { kx = W / 2; ky = H / 2; } });
  stage.addEventListener('blur', function () { ring.className = 'ring'; kdown = false; last = null; });

  /* ---------- controls ---------- */

  var HELP = {
    outline: 'Inks only the picture’s edges near your pen. A light press takes the strong edges, a firm press adds the faint ones.',
    trace: 'Hatch lines that follow the picture appear around your pen: more where it is dark, none on white.',
    plain: 'Draws where you draw, for comparison.'
  };
  function showPen() {
    $('k-outline').hidden = pen !== 'outline';
    $('k-trace').hidden = pen !== 'trace';
    $('penhelp').textContent = HELP[pen];
  }
  function pressUI() {
    var inputs = document.querySelectorAll('input[name=press]'), i;
    for (i = 0; i < inputs.length; i++) inputs[i].disabled = penSeen;
    $('presshint').textContent = penSeen ? 'Using your pen’s own pressure.' : 'With a pen that reports pressure, the pen’s own pressure is used.';
  }
  function bindRadios(name, fn) {
    var inputs = document.querySelectorAll('input[name=' + name + ']'), i;
    for (i = 0; i < inputs.length; i++) inputs[i].addEventListener('change', function (e) { fn(e.target.value); });
  }
  bindRadios('pen', function (v) { pen = v; last = null; showPen(); say(v === 'outline' ? 'Outline pen.' : v === 'trace' ? 'Trace pen.' : 'Pen.'); });
  bindRadios('ko', function (v) { kO = v; });
  bindRadios('kt', function (v) { kT = v; });
  bindRadios('press', function (v) { press = v; });

  function clearInk(msg) {
    token++; dropQueue(); ictx.clearRect(0, 0, W, H);
    if (F) { F.laid.fill(0); F.seed[0].fill(0); F.seed[1].fill(0); }
    last = null;
    if (msg) say(msg);
  }
  $('clear').addEventListener('click', function () { clearInk('Cleared.'); });
  $('show').addEventListener('change', function (e) { picC.className = e.target.checked ? '' : 'off'; });
  $('sample').addEventListener('click', loadSample);
  $('file').addEventListener('change', function (e) { if (e.target.files && e.target.files[0]) loadFile(e.target.files[0]); e.target.value = ''; });
  $('save').addEventListener('click', function () {
    flush(true);
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.drawImage(inkC, 0, 0);
    c.toBlob(function (b) {
      if (!b) return;
      var u = URL.createObjectURL(b), a = document.createElement('a');
      a.href = u; a.download = 'my-ink.png'; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
      say('Saved as my-ink.png.');
    }, 'image/png');
  });

  // Sweep: a built-in zigzag over the whole picture, so you can see the pen at work without steering it.
  $('sweep').addEventListener('click', function () {
    if (!F) return;
    // The plain Pen draws exactly where it is told, so a sweep with it is only a zigzag of lines. Sweep with Outline instead.
    if (pen === 'plain') { document.querySelector('input[name=pen][value=outline]').checked = true; pen = 'outline'; last = null; showPen(); }
    var my = ++token, R = pen === 'outline' ? outlineReach() : pen === 'trace' ? traceReach() : 40 * U;
    var gap = Math.max(6 * U, R * (pen === 'plain' ? 1 : 1.3)), step = Math.max(2 * U, R * 0.3), pts = [], y, x, dir = 1, row = 0;
    for (y = gap / 2; y < H; y += gap, row++) {
      var line = [];
      for (x = 0; x <= W; x += step) line.push([x, y]);
      if (dir < 0) line.reverse();
      line.push(null); pts = pts.concat(line); dir = -dir;
    }
    var pr = press === 'firm' ? 0.85 : 0.3, i = 0;
    say('Sweeping the picture.');
    function run() {
      if (my !== token) return;
      var n = reduce ? 1e9 : 160, c = 0;
      while (i < pts.length && c < n) {
        var p = pts[i++]; c++;
        if (!p) last = null; else addPoint(p[0], p[1], pr);
      }
      if (i < pts.length) requestAnimationFrame(run);
      else { last = null; flush(reduce); say('Done. Clear to start over, or draw on top.'); }
    }
    last = null; run();
  });

  /* ---------- loading a picture ---------- */

  function fit(src, w0, h0, credit) {
    token++; dropQueue(); F = null; last = null;
    var s = Math.min(1, MAXSIDE / Math.max(w0, h0));
    W = Math.max(1, Math.round(w0 * s)); H = Math.max(1, Math.round(h0 * s)); U = W / 700;
    picC.width = inkC.width = W; picC.height = inkC.height = H;
    stage.style.setProperty('--r', (W / H).toFixed(4)); stage.parentNode.style.setProperty('--r', (W / H).toFixed(4));
    pctx.fillStyle = '#fff'; pctx.fillRect(0, 0, W, H); pctx.drawImage(src, 0, 0, W, H);
    $('credit').textContent = credit;
    kmoved = false; kx = W / 2; ky = H / 2; ring.className = 'ring';
    say('Reading the picture.');
    setTimeout(function () {
      try {
        F = analyze(pctx.getImageData(0, 0, W, H).data, W, H);
        say(F.N < 40 ? 'Ready, but this picture has few clear edges. Outline and Trace work best on line art.' : 'Ready. Draw over the picture with a finger, mouse or pen.');
      } catch (err) { say('That picture could not be opened. Try a JPEG or PNG, under 30 MB.'); }
    }, 30);
  }
  function loadSample() {
    var im = new Image();
    im.onload = function () { fit(im, im.naturalWidth, im.naturalHeight, 'Sample: detail, Susano-o no Mikoto Killing the Eight-headed Dragon, Torii Kiyomasu II, 1748. Public domain.'); };
    im.onerror = function () { say('The sample picture could not be loaded.'); };
    im.src = 'art/world-of-yokai.webp';
  }
  function loadFile(f) {
    if (f.size > MAXFILE) { say('That picture is too large. Try one under 30 MB.'); return; }
    if (f.type && f.type.indexOf('image/') !== 0) { say('That is not a picture this page can open. Try a JPEG or PNG.'); return; }
    var url = URL.createObjectURL(f), im = new Image();
    im.onload = function () {
      URL.revokeObjectURL(url);
      if (im.naturalWidth * im.naturalHeight > MAXPIX) { say('That picture is too large. Try one under 40 megapixels.'); return; }
      fit(im, im.naturalWidth, im.naturalHeight, 'Your picture. It stays in your browser.');
    };
    im.onerror = function () { URL.revokeObjectURL(url); say('That picture could not be opened. Try a JPEG or PNG, under 30 MB.'); };
    im.src = url;
  }
  stage.addEventListener('dragover', function (e) { e.preventDefault(); stage.classList.add('drop'); });
  stage.addEventListener('dragleave', function () { stage.classList.remove('drop'); });
  stage.addEventListener('drop', function (e) {
    e.preventDefault(); stage.classList.remove('drop');
    var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) loadFile(f);
  });

  document.querySelector('.controls').addEventListener('submit', function (e) { e.preventDefault(); });
  showPen(); pressUI();
  loadSample();
  }

  // Start now, or (when the container says data-lazy) once it is near the screen, so the page's first paint is not delayed.
  if (host.hasAttribute('data-lazy') && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (es, o) {
      if (es[0].isIntersecting) { o.disconnect(); start(); }
    }, { rootMargin: '400px' }).observe(host);
  } else start();
})();
