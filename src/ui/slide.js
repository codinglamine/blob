// One pill for whatever is picked, everywhere: the picked thing wears it (its ::before, behind the words), and when
// another is picked the pill slides over from the last place. At rest it is part of its own row, so it scrolls, folds
// and is dragged with it. picked: a selector; box.dataset.page: when it changes, the pill is simply there.
function slidePill(box, picked, ms = 280, sized = true) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let at = null, last = null, page, run = null, off = null;
  const place = (el) => {
    const r = el.getBoundingClientRect(), b = box.getBoundingClientRect();
    return r.width && r.height ? { x: r.left - b.left + box.scrollLeft, y: r.top - b.top + box.scrollTop, w: r.width, h: r.height } : null;
  };
  const look = () => {
    const el = box.querySelector(picked);
    if (el === at) return;
    let from = page === box.dataset.page ? (at && at.isConnected ? place(at) : last) : null;
    if (run && from) { // still on its way there: it turns round from where it is
      const left = 1 - (run.effect.getComputedTiming().progress ?? 1);
      from = { x: from.x + off.x * left, y: from.y + off.y * left, w: from.w + off.w * left, h: from.h + off.h * left };
    }
    if (run) run.cancel();
    run = null; at = el; page = box.dataset.page;
    const to = last = el && place(el);
    off = from && to && { x: from.x - to.x, y: from.y - to.y, w: from.w - to.w, h: from.h - to.h };
    const go = off && !calm.matches && Math.abs(off.x) + Math.abs(off.y) > 1 && Math.abs(off.y) < box.clientHeight;
    box.classList.toggle('sliding', !!go);
    if (!go) return;
    const start = { translate: `${off.x}px ${off.y}px` }, end = { translate: '0px 0px' };
    if (sized && Math.abs(off.w) + Math.abs(off.h) > 1) { Object.assign(start, { width: from.w + 'px', height: from.h + 'px' }); Object.assign(end, { width: to.w + 'px', height: to.h + 'px' }); }
    // Like a drop pulled along: a little longer the way it goes, on the way.
    const along = Math.min(0.14, Math.hypot(off.x, off.y) / 900), pull = { offset: 0.35, scale: Math.abs(off.x) > Math.abs(off.y) ? `${1 + along} ${1 - along * 0.7}` : `${1 - along * 0.25} ${1 + along}` };
    const mine = run = el.animate([start, pull, end], { duration: ms, easing: 'cubic-bezier(0.32, 0.72, 0, 1)', pseudoElement: '::before' });
    mine.onfinish = () => { if (run === mine) { run = null; box.classList.remove('sliding'); } };
  };
  new MutationObserver(look).observe(box, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'aria-selected'] });
  look();
}
