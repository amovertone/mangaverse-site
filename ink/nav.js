/* Rack follows the page (aria-current). */
(function () {
  var r = document.querySelector('.rack');
  if (!r || !window.IntersectionObserver) return;
  document.documentElement.classList.add('nav-js');
  var L = [].slice.call(r.querySelectorAll('a[href^="#"]')), M = new Map(), E = [], S = new Set(), c = -1, k = 0;
  L.forEach(function (a, i) {
    (a.getAttribute('data-sections') || a.hash.slice(1)).split(' ').forEach(function (d) {
      var e = document.getElementById(d); if (e) { M.set(e, i); E.push(e); }
    });
  });
  E.sort(function (a, b) { return a.compareDocumentPosition(b) & 4 ? -1 : 1; });
  function set(i) {
    if (i === c) return;
    c = i;
    L.forEach(function (a, j) { j === i ? a.setAttribute('aria-current', 'location') : a.removeAttribute('aria-current'); });
    var a = L[i], row = getComputedStyle(r).flexDirection === 'row',
        b = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    r.scrollTo(row ? { left: a.offsetLeft - (r.clientWidth - a.offsetWidth) / 2, behavior: b }
                   : { top: a.offsetTop - (r.clientHeight - a.offsetHeight) / 2, behavior: b });
  }
  function pick() {
    if (Date.now() < k) return;
    if (scrollY < 40) return set(0);
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) return set(L.length - 1);
    for (var n = 0; n < E.length; n++) if (S.has(E[n])) return set(M.get(E[n]));
  }
  var o = new IntersectionObserver(function (l) {
    l.forEach(function (e) { e.isIntersecting ? S.add(e.target) : S.delete(e.target); });
    pick();
  }, { rootMargin: '-45% 0px -50% 0px' });
  E.forEach(function (e) { o.observe(e); });
  addEventListener('scroll', pick, { passive: true });
  addEventListener('scrollend', function () { k = 0; pick(); });
  L.forEach(function (a, i) { a.addEventListener('click', function () { set(i); k = Date.now() + 1200; }); });
  pick();
})();
