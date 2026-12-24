// Drawing a box on the screen: press, pull, let go. Or, when it is only about one place: a click.
const box = document.getElementById('box'), ring = document.getElementById('ring');
let from = null, spot = null;
app.on('spot', (s) => { spot = s; document.body.classList.add('spot'); ring.hidden = false; ring.style.width = ring.style.height = s.d + 'px'; put(s); document.getElementById('say').textContent = 'Click where it should go. Esc to cancel.'; });
const put = (p) => { ring.style.transform = `translate(${p.x - spot.d / 2}px, ${p.y - spot.d / 2}px)`; };
const now = (e) => ({ x: Math.min(from.x, e.clientX), y: Math.min(from.y, e.clientY), width: Math.abs(e.clientX - from.x), height: Math.abs(e.clientY - from.y) });
addEventListener('pointerdown', (e) => { if (e.button !== 0) { app.send('picked', null); return; } if (spot) { app.send('picked', { x: e.clientX, y: e.clientY, width: 0, height: 0 }); return; } from = { x: e.clientX, y: e.clientY }; document.body.setPointerCapture(e.pointerId); });
addEventListener('pointermove', (e) => {
  if (spot) put({ x: e.clientX, y: e.clientY });
  if (!from) return;
  const b = now(e); box.hidden = false; document.body.classList.add('drawing');
  Object.assign(box.style, { left: b.x + 'px', top: b.y + 'px', width: b.width + 'px', height: b.height + 'px' });
});
addEventListener('pointerup', (e) => { if (!from) return; const b = now(e); from = null; if (b.width > 12 && b.height > 12) app.send('picked', b); else { box.hidden = true; document.body.classList.remove('drawing'); } });
addEventListener('keydown', (e) => { if (e.key === 'Escape') app.send('picked', null); });
addEventListener('contextmenu', (e) => e.preventDefault());
app.send('ready');
