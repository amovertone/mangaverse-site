/* Light/dark switch: follows the device until the visitor picks one, then remembers it on this device. */
(function () {
  var r = document.documentElement, mq = matchMedia('(prefers-color-scheme: light)'), B = document.querySelector('.theme-toggle');
  if (!B) return;
  function light() { var t = r.dataset.theme; return t ? t === 'light' : mq.matches; }
  function show() { B.setAttribute('aria-pressed', light() ? 'true' : 'false'); }
  B.addEventListener('click', function () {
    var t = light() ? 'dark' : 'light';
    r.dataset.theme = t;
    try { localStorage.setItem('ink-theme', t); } catch (e) {}
    show();
  });
  if (mq.addEventListener) mq.addEventListener('change', show);
  show();
})();
