// The words beside the blob. A line keeps its place while it grows, so only what is new moves.
const have = new Map();
// Copy: what you have selected, or without that the whole answer your pointer is on.
const copy = Object.assign(document.createElement('button'), { id: 'copy', className: 'off', textContent: 'Copy' }); document.documentElement.append(copy);
let on = null, spotsWas = '';
const picked = () => { const s = getSelection(); return s && !s.isCollapsed && s.toString().trim() ? s : null; };
function offer() {
  const s = picked(); if (!s && !on) { copy.classList.add('off'); return spots(); }
  const r = s ? s.getRangeAt(0).getBoundingClientRect() : on.getBoundingClientRect(); copy.textContent = 'Copy'; copy.classList.remove('off');
  copy.style.left = Math.max(4, Math.min(innerWidth - copy.offsetWidth - 4, r.right - copy.offsetWidth + (s ? 0 : 6))) + 'px';
  copy.style.top = Math.max(2, r.top - (s ? 30 : 16)) + 'px'; spots();
}
// Where the bubbles are, for the app: only there does this window catch the mouse.
function spots() {
  const list = [...document.querySelectorAll('p:not(.wait), .chips button'), ...(copy.classList.contains('off') ? [] : [copy])].map((e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  const is = JSON.stringify(list); if (is !== spotsWas) { spotsWas = is; app.send('spots', list); }
}
document.addEventListener('pointerover', (e) => { const p = e.target.closest && e.target.closest('p.blob:not(.wait)'); if (e.buttons || e.target === copy) return; on = p || null; offer(); });
document.addEventListener('pointerup', (e) => { if (e.target !== copy) setTimeout(offer, 0); });
app.on('over', (is) => { if (!is && !picked()) { on = null; offer(); } });
copy.onclick = () => { const s = picked(); app.send('copy', s ? s.toString() : on && on !== [...document.querySelectorAll('p.blob')].pop() ? on.textContent : undefined); copy.textContent = 'Copied'; setTimeout(() => { getSelection().removeAllRanges(); on = null; offer(); }, 900); };
app.on('show', ({ lines, dark, right, down }) => {
  document.documentElement.dataset.scheme = dark ? 'dark' : 'light';
  document.body.className = (right ? 'right ' : '') + (down ? 'down' : '');
  for (const [id, p] of have) if (!lines.some((l) => l.id === id)) { p.remove(); have.delete(id); }
  lines.forEach((l, i) => {
    if (l.who === 'chips') { let c = have.get(l.id); if (!c) { c = document.createElement('div'); c.className = 'chips'; c.append(...l.list.map((t, k) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.style.animationDelay = `${80 + k * 45}ms`; b.onclick = () => app.send('chip', k); return b; })); have.set(l.id, c); } if (document.body.children[i] !== c) document.body.insertBefore(c, document.body.children[i] || null); return; } // things to press
    let p = have.get(l.id); if (!p) { p = document.createElement('p'); have.set(l.id, p); }
    if (document.body.children[i] !== p) document.body.insertBefore(p, document.body.children[i] || null);
    if (p.textContent !== l.text) p.textContent = l.text;
    p.className = `${l.who}${l.old ? ' old' : ''}${l.wait ? ' wait' : ''}`;
  });
  spots(); setTimeout(spots, 300); // again when they have come to rest
});
app.on('leave', () => { document.body.classList.add('out'); setTimeout(() => { if (document.body.classList.contains('out')) { have.clear(); document.body.replaceChildren(); on = null; getSelection().removeAllRanges(); offer(); spotsWas = ''; } }, 170); });
app.send('ready');
