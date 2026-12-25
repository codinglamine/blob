// He stands beside the version you are reading, wears what goes with it (data-wear, from src/news.json) and looks at your
// pointer, or at the words when that is far away. His body is the app's own (blob.js, liquid.js, acts.js).
(() => {
  const host = document.getElementById('he'), look = { color: 'blue', shape: 'drop', wear: 'none' }, all = [...document.querySelectorAll('.all article')];
  const face = liveBlob(host, look, host.clientWidth), acts = blobActs(face, look);
  let on = null, hand = null, soon = 0;
  const dress = (w) => { Object.assign(look, { shades: w === 'shades', tache: w === 'tache' }); face.become({ ...look }); face.dress(w === 'shades' || w === 'tache' ? 'none' : w); };
  const gaze = () => {
    const b = host.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2, near = hand && Math.hypot(hand.x - x, hand.y - y) < 520;
    if (near) return face.gaze((hand.x - x) * 0.5, (hand.y - y) * 0.5);
    const t = on && on.getBoundingClientRect(); if (t) face.gaze(t.left - x > 0 ? 90 : -90, Math.max(-60, Math.min(60, t.top + 40 - y)));
  };
  const read = () => {
    soon = 0; const b = host.getBoundingClientRect(), line = Math.min(b.top + b.height * 0.7, innerHeight * 0.62); let now = all[0];
    for (const a of all) if (a.getBoundingClientRect().top <= line) now = a;
    if (now !== on) { const first = !on; on = now; dress(now.dataset.wear); if (!first) face.hop(0.6); } gaze();
  };
  const later = () => { if (!soon) soon = requestAnimationFrame(read); };
  addEventListener('scroll', later, { passive: true }); addEventListener('resize', later);
  addEventListener('pointermove', (e) => { hand = { x: e.clientX, y: e.clientY }; later(); }, { passive: true });
  face.el.style.pointerEvents = 'auto'; face.el.addEventListener('click', () => { face.hop(1); acts.some(); });
  setInterval(() => { if (!document.hidden) face.blink(); }, 3700);
  const bar = document.querySelector('.bar'), up = () => bar.classList.toggle('up', scrollY > 24); addEventListener('scroll', up, { passive: true }); up();
  read();
})();
