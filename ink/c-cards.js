/* Store cards: one every 6 seconds. Stops on hover, keyboard focus, off screen and under reduced motion. */
document.querySelectorAll('.cards').forEach(function (box) {
  var track = box.querySelector('.cards-track'), slides = track.querySelectorAll('.slide'),
      dots = box.querySelectorAll('.cards-dots button'), play = box.querySelector('.cards-play'),
      calm = matchMedia('(prefers-reduced-motion: reduce)'),
      at = 0, on = !calm.matches, over = false, focused = false, seen = false, timer = 0;
  box.querySelector('.cards-bar').hidden = false;
  function left(i) { return slides[i].offsetLeft - slides[0].offsetLeft; }
  function mark(i) {
    at = i;
    dots.forEach(function (d, j) { j === i ? d.setAttribute('aria-current', 'true') : d.removeAttribute('aria-current'); });
  }
  function go(i) {
    i = (i + slides.length) % slides.length;
    track.scrollTo({ left: left(i), behavior: calm.matches ? 'auto' : 'smooth' });
    mark(i);
  }
  function run() {
    clearTimeout(timer);
    play.classList.toggle('is-off', !on);
    play.setAttribute('aria-label', on ? 'Pause slideshow' : 'Play slideshow');
    track.setAttribute('aria-live', on ? 'off' : 'polite');
    if (on && seen && !over && !focused && !document.hidden) timer = setTimeout(function () { go(at + 1); run(); }, 6000);
  }
  box.querySelectorAll('[data-go]').forEach(function (b) {
    b.addEventListener('click', function () { go(at + Number(b.dataset.go)); run(); });
  });
  dots.forEach(function (d, i) { d.addEventListener('click', function () { go(i); run(); }); });
  play.addEventListener('click', function () { on = !on; if (on) focused = over = false; run(); });
  /* A swipe or trackpad scroll moves the marks once it settles. */
  var settle = 0;
  track.addEventListener('scroll', function () {
    clearTimeout(settle);
    settle = setTimeout(function () {
      var best = 0;
      for (var i = 1; i < slides.length; i++) if (Math.abs(left(i) - track.scrollLeft) < Math.abs(left(best) - track.scrollLeft)) best = i;
      mark(best); run();
    }, 120);
  }, { passive: true });
  box.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { over = true; run(); } });
  box.addEventListener('pointerleave', function () { over = false; run(); });
  box.addEventListener('focusin', function (e) { if (e.target.matches(':focus-visible')) { focused = true; run(); } });
  box.addEventListener('focusout', function (e) { if (!box.contains(e.relatedTarget)) { focused = false; run(); } });
  calm.addEventListener('change', function () { on = !calm.matches; run(); });
  document.addEventListener('visibilitychange', run);
  if (window.IntersectionObserver) new IntersectionObserver(function (l) { seen = l[0].isIntersecting; run(); }, { threshold: .5 }).observe(track);
  mark(0); run();
});

/* Theme reveal: the quarter of the screen under the pointer or finger picks the theme. Nothing moves by itself. */
(function () {
  var box = document.querySelector('.looks');
  if (!box) return;
  var shot = box.querySelector('.looks-shot'), views = shot.querySelectorAll('figure'), grip = shot.querySelector('.looks-grip'),
      names = box.querySelectorAll('.looks-names button'), rail = box.querySelectorAll('.looks-rail i'),
      calm = matchMedia('(prefers-reduced-motion: reduce)'), at = -1, start = null, sliding = false;
  box.classList.add('is-on');
  box.querySelector('.looks-rail').hidden = box.querySelector('.looks-names').hidden = false;
  shot.setAttribute('role', 'slider');
  shot.setAttribute('tabindex', '0');
  shot.setAttribute('aria-label', 'Theme preview');
  shot.setAttribute('aria-valuemin', '1');
  shot.setAttribute('aria-valuemax', String(views.length));
  function go(i) {
    i = Math.max(0, Math.min(views.length - 1, i));
    if (i === at) return;
    var was = at;
    at = i;
    views.forEach(function (v, j) {
      v.classList.remove('under', 'over', 'wipe-on', 'wipe-back');
      if (j === was) v.classList.add('under');
    });
    void shot.offsetWidth; /* so a theme picked again wipes again */
    views[i].classList.add('over');
    if (was >= 0 && !calm.matches) views[i].classList.add(i > was ? 'wipe-on' : 'wipe-back');
    names.forEach(function (b, j) { b.setAttribute('aria-pressed', String(j === i)); });
    rail.forEach(function (r, j) { r.classList.toggle('is-at', j === i); });
    shot.setAttribute('aria-valuenow', String(i + 1));
    shot.setAttribute('aria-valuetext', names[i].textContent);
  }
  function under(e) {
    var r = shot.getBoundingClientRect();
    go(Math.floor((e.clientX - r.left) / r.width * views.length));
    if (e.pointerType === 'mouse') {
      grip.style.left = (e.clientX - r.left - shot.clientLeft) + 'px';
      grip.style.top = (e.clientY - r.top - shot.clientTop) + 'px';
      shot.classList.add('is-hover');
    }
  }
  shot.addEventListener('pointerdown', function (e) { start = e; sliding = false; });
  shot.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'mouse') return under(e);
    if (!start) return;
    /* A finger counts once it moves sideways, so scrolling the page leaves the theme alone. */
    var x = Math.abs(e.clientX - start.clientX), y = Math.abs(e.clientY - start.clientY);
    if (!sliding && x > 8 && x > y) { sliding = true; shot.setPointerCapture(e.pointerId); }
    if (sliding) under(e);
  });
  shot.addEventListener('pointerup', function (e) { if (start) under(e); start = null; });
  shot.addEventListener('pointercancel', function () { start = null; });
  shot.addEventListener('pointerleave', function () { shot.classList.remove('is-hover'); });
  shot.addEventListener('keydown', function (e) {
    var to = { ArrowRight: at + 1, ArrowUp: at + 1, ArrowLeft: at - 1, ArrowDown: at - 1, Home: 0, End: views.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    go(to);
  });
  names.forEach(function (b, i) { b.addEventListener('click', function () { go(i); }); });
  go(0);
})();
