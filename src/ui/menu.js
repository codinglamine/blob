// The menu. The app sends the rows; a click sends back which one it was.
const box = document.getElementById('menu');
// The agents that are working: a line for each, with what it is at and a ring that fills. While you look, one that ends stays, with a tick.
const MOST = 3; let seen = [];
function fill(b, list, fresh) {
  const mk = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }, busy = (h) => h.state === 'works' || h.state === 'waits';
  if (fresh) seen = list.length > MOST ? [...list.slice(0, MOST - 1), { more: list.length - MOST + 1 }] : list; else seen = seen.map((h) => (h.more ? h : list.find((x) => x.id === h.id) || { ...h, state: 'done', now: 'Done' }));
  const n = seen.reduce((t, h) => t + (h.more || (busy(h) ? 1 : 0)), 0), top = mk('span', 'one'); top.append(mk('b', '', !n ? 'All done' : n === 1 ? '1 agent working' : `${n} agents working`), iconOf('next'));
  b.replaceChildren(top, ...seen.map((h) => {
    const r = mk('span', 'who'); if (h.more) { r.classList.add('rest'); r.append(mk('span', 'say', `and ${h.more} more`)); return r; }
    const k = kindOf(h.name), t = mk('i', 'tile'), say = mk('span', 'say'), done = h.state === 'done', part = done ? 1 : h.of ? Math.max(0.08, (h.at - 0.5) / h.of) : h.state === 'waits' ? 0 : 0.08, ring = mk('span', done ? 'far full' : 'far'); r.dataset.tint = k.tint; t.append(iconOf(k.icon));
    say.append(mk('b', '', h.name), mk('small', '', done ? 'Done' : h.state === 'stuck' ? 'Didn’t work' : h.now || 'Starting')); ring.style.setProperty('--part', Math.min(1, part)); ring.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.500"/><circle class="in_" cx="12" cy="12" r="9.500" pathLength="1"/></svg>'; if (done) ring.append(iconOf('check')); r.append(t, say, ring); return r;
  }));
  b.setAttribute('aria-label', top.textContent + '. ' + seen.filter((h) => !h.more).map((h) => `${h.name}: ${h.now || 'starting'}`).join('. '));
}
app.on('mates', (it) => { const b = box.querySelector('.mates'); if (b && it) fill(b, it.mates, false); });
const rows = () => [...box.querySelectorAll('.it')];
const light = (el) => rows().forEach((r) => r.classList.toggle('on', r === el));
app.on('show', ({ items, dark, ox, oy }) => {
  document.documentElement.dataset.scheme = dark ? 'dark' : 'light';
  document.documentElement.style.setProperty('--ox', ox); document.documentElement.style.setProperty('--oy', oy);
  box.replaceChildren(...items.map((it) => {
    if (!it) return document.createElement('hr');
    if (it.mates) { const b = document.createElement('button'); b.className = 'it mates'; b.type = 'button'; b.setAttribute('role', 'menuitem'); fill(b, it.mates, true); b.onpointermove = () => light(b); b.onclick = () => app.send('pick', 'crew'); return b; }
    const b = document.createElement('button'), s = iconOf(it.id), t = document.createElement('b'), k = document.createElement('kbd');
    b.className = 'it'; b.type = 'button'; b.setAttribute('role', 'menuitem'); t.textContent = it.text; k.textContent = it.key || '';
    b.append(s, t, k); b.onpointermove = () => light(b); b.onclick = () => app.send('pick', it.id);
    return b;
  }));
  box.className = items[0] && items[0].mates ? 'in' : 'in up';
});
app.on('leave', () => { box.className = 'out'; });
box.addEventListener('pointerleave', () => light(null));
document.addEventListener('keydown', (e) => {
  const all = rows(), at = all.findIndex((r) => r.classList.contains('on'));
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); light(all[(at + (e.key === 'ArrowDown' ? 1 : at < 0 ? 0 : -1) + all.length) % all.length]); }
  else if (e.key === 'Enter' && at >= 0) all[at].click();
  else if (e.key === 'Escape') app.send('pick', '');
});
document.addEventListener('contextmenu', (e) => e.preventDefault());
slidePill(box, '.on', 180);
app.send('ready');
