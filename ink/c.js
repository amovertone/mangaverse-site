// Light the current chapter and tool, and open any folded part that a link points into.
(() => {
  const pairs = sel => [...document.querySelectorAll(sel)].map(a => [a, document.querySelector(a.getAttribute("href"))]);
  const menu = pairs("#menu a"), rack = pairs("#rack a");
  // inside a swipe carousel only the slide on screen counts
  const onScreen = el => {
    const t = el.closest(".swipe-track");
    return !t || Math.abs(el.closest(".cell").getBoundingClientRect().left - t.getBoundingClientRect().left) < 40;
  };
  const passed = el => el.getClientRects().length > 0 && el.getBoundingClientRect().top < innerHeight * .25 && onScreen(el);
  const light = (list, on) => list.forEach(([a]) => a === on ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"));
  let queued = false;
  const mark = () => {
    queued = false;
    const chapter = menu.filter(([, c]) => passed(c)).pop();
    light(menu, chapter && chapter[0]);
    // the deepest tool passed; inside a closed fold, the chapter's first tool stands for it
    let tool = rack.filter(([, el]) => passed(el)).pop();
    if (chapter && (!tool || !chapter[1].contains(tool[1]))) {
      const own = rack.find(([, el]) => chapter[1].contains(el));
      if (!tool || !tool[1].closest(".extras")) tool = own;
    }
    light(rack, tool && tool[0]);
  };
  addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(mark); } }, { passive: true });
  // the demo and folds change the page height without a scroll
  new ResizeObserver(mark).observe(document.body);

  const reveal = hash => {
    const el = hash && document.getElementById(hash.slice(1));
    if (!el) return;
    for (let d = el.closest("details"); d; d = d.parentElement.closest("details")) d.open = true;
    el.scrollIntoView();
  };
  addEventListener("hashchange", () => reveal(location.hash));
  // a second tap on the same link changes no hash, so open the fold on the click too
  document.addEventListener("click", e => {
    const a = e.target.closest('#rack a, #menu a');
    if (a && a.hash === location.hash) { e.preventDefault(); reveal(a.hash); }
  });
  for (const box of document.querySelectorAll(".swipe")) {
    const track = box.querySelector(".swipe-track"), at = box.querySelector(".swipe-at");
    const cells = [...track.children], buttons = [...box.querySelectorAll("button[data-step]")];
    const step = () => cells[1] ? cells[1].offsetLeft - cells[0].offsetLeft : track.clientWidth;
    const show = () => {
      const i = Math.round(track.scrollLeft / step());
      const seen = Math.round(track.clientWidth / step()) || 1;
      at.textContent = (seen > 1 ? `${i + 1}\u2013${Math.min(i + seen, cells.length)}` : i + 1) + " / " + cells.length;
      // one-at-a-time carousels take the height of the slide shown
      track.style.height = (box.classList.contains("one") || seen === 1) && cells[i] ? cells[i].offsetHeight + "px" : "";
      mark();
    };
    buttons.forEach(b => b.addEventListener("click", () => {
      const end = track.scrollWidth - track.clientWidth, d = +b.dataset.step;
      const to = d > 0 && track.scrollLeft >= end - 4 ? 0 : d < 0 && track.scrollLeft <= 4 ? end : track.scrollLeft + d * step();
      track.scrollTo({ left: to });
    }));
    track.addEventListener("scroll", () => requestAnimationFrame(show), { passive: true });
    new ResizeObserver(show).observe(track);
    cells.forEach(c => new ResizeObserver(show).observe(c.firstElementChild));
  }
  reveal(location.hash);
  mark();
})();
