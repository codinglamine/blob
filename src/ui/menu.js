// The menu. The app sends the rows; a click sends back which one it was.
const box = document.getElementById('menu');
const ICONS = {
  talk: '<rect x="9" y="3" width="6" height="11.500" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3"/>',
  screen: '<rect x="3" y="4.500" width="18" height="12.500" rx="3"/><path d="M9 20.500h6"/>',
  part: '<path d="M4 8.500V6.500A2.500 2.500 0 0 1 6.500 4h2M15.500 4h2A2.500 2.500 0 0 1 20 6.500v2M20 15.500v2a2.500 2.500 0 0 1-2.500 2.500h-2M8.500 20h-2A2.500 2.500 0 0 1 4 17.500v-2"/>',
  copied: '<rect x="5" y="5" width="14" height="16" rx="3"/><path d="M9 5V4.500A1.500 1.500 0 0 1 10.500 3h3A1.500 1.500 0 0 1 15 4.500V5M9 11h6M9 15h4"/>',
  todo: '<rect x="4" y="4" width="16" height="16" rx="4.500"/><path d="m8.500 12.300 2.500 2.500 4.800-5.300"/>',
  board: '<rect x="3" y="4" width="18" height="13" rx="2.500"/><path d="M7 13c2-5 3.500-5 5-2s3 1.500 5-2M9 21l1.500-4M15 21l-1.500-4"/>',
  spot: '<path d="M4 5.500h5v4.500h5v4.500h5V19"/><path d="M16 16.500l3 3 2.500-3"/>',
  new: '<path d="M12 5v14M5 12h14"/>',
  news: '<path d="M5 6.500h8M5 12h14M5 17.500h14"/><circle cx="18" cy="6.500" r="1.600"/>',
  settings: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.600"/><circle cx="8" cy="17" r="2.600"/>',
  hide: '<path d="M3.500 12S6.500 6 12 6s8.500 6 8.500 6-3 6-8.500 6-8.500-6-8.500-6Z"/><path d="M4.500 19.500l15-15"/>',
  quit: '<path d="M12 4v7"/><path d="M7.300 7.200a7 7 0 1 0 9.400 0"/>',
};
const rows = () => [...box.querySelectorAll('.it')];
const light = (el) => rows().forEach((r) => r.classList.toggle('on', r === el));
app.on('show', ({ items, dark, ox, oy }) => {
  document.documentElement.dataset.scheme = dark ? 'dark' : 'light';
  document.documentElement.style.setProperty('--ox', ox); document.documentElement.style.setProperty('--oy', oy);
  box.replaceChildren(...items.map((it) => {
    if (!it) return document.createElement('hr');
    const b = document.createElement('button'), s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), t = document.createElement('b'), k = document.createElement('kbd');
    b.className = 'it'; b.type = 'button'; b.setAttribute('role', 'menuitem'); s.setAttribute('viewBox', '0 0 24 24'); s.innerHTML = ICONS[it.id] || ''; t.textContent = it.text; k.textContent = it.key || '';
    b.append(s, t, k); b.onpointermove = () => light(b); b.onclick = () => app.send('pick', it.id);
    return b;
  }));
  box.className = 'in';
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
