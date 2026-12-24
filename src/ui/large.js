// One picture, large. Turn the wheel or click to come nearer, pull it about, Esc to close.
const $ = (id) => document.getElementById(id), pic = $('pic'), view = $('view'), body = document.body;
let z = 1, x = 0, y = 0, held = null, went = false;
function put() {
  const b = view.getBoundingClientRect(), mx = (b.width * (z - 1)) / 2, my = (b.height * (z - 1)) / 2; x = Math.max(-mx, Math.min(mx, x)); y = Math.max(-my, Math.min(my, y));
  pic.style.transform = z === 1 ? '' : `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${z.toFixed(3)})`; body.classList.toggle('near', z > 1); $('less').disabled = z === 1;
}
function near(k, at) { // the place under the pointer stays where it is
  const b = view.getBoundingClientRect(), px = at ? at.clientX - b.x - b.width / 2 : 0, py = at ? at.clientY - b.y - b.height / 2 : 0, to = Math.max(1, Math.min(6, z * k)); x = px - ((px - x) * to) / z; y = py - ((py - y) * to) / z; z = to; put();
}
view.addEventListener('wheel', (e) => near(e.deltaY < 0 ? 1.18 : 1 / 1.18, e), { passive: true });
view.addEventListener('pointerdown', (e) => { if (e.button) return; view.setPointerCapture(e.pointerId); held = { x: e.clientX - x, y: e.clientY - y, sx: e.clientX, sy: e.clientY }; went = false; });
view.addEventListener('pointermove', (e) => { if (!held) return; if (!went && Math.hypot(e.clientX - held.sx, e.clientY - held.sy) < 4) return; went = true; body.classList.add('held'); x = e.clientX - held.x; y = e.clientY - held.y; put(); });
view.addEventListener('pointerup', (e) => { if (!held) return; held = null; body.classList.remove('held'); if (!went) { if (z > 1) { z = 1; x = y = 0; put(); } else near(2.2, e); } });
view.addEventListener('pointercancel', () => { held = null; body.classList.remove('held'); });
$('more').onclick = () => near(1.5); $('less').onclick = () => near(1 / 1.5); $('close').onclick = () => app.send('close'); $('page').onclick = () => app.send('page');
addEventListener('keydown', (e) => { if (e.key === 'Escape') app.send('close'); if (e.key === '+' || e.key === '=') near(1.3); if (e.key === '-') near(1 / 1.3); });
app.on('show', (p) => { document.documentElement.dataset.scheme = p.dark ? 'dark' : 'light'; z = 1; x = y = 0; put(); pic.src = p.data; pic.alt = p.title; $('title').textContent = p.title; $('by').textContent = p.by; $('page').hidden = !p.page; body.classList.remove('out', 'in'); void body.offsetWidth; body.classList.add('in'); });
app.on('better', (d) => { const i = new Image(); i.onload = () => { pic.src = d; }; i.src = d; });
app.on('leave', () => { body.classList.remove('in'); body.classList.add('out'); });
app.send('ready');
