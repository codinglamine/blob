// The words beside the blob. A line keeps its place while it grows, so only what is new moves.
const have = new Map();
app.on('show', ({ lines, dark, right, down }) => {
  document.documentElement.dataset.scheme = dark ? 'dark' : 'light';
  document.body.className = (right ? 'right ' : '') + (down ? 'down' : '');
  for (const [id, p] of have) if (!lines.some((l) => l.id === id)) { p.remove(); have.delete(id); }
  lines.forEach((l, i) => {
    let p = have.get(l.id); if (!p) { p = document.createElement('p'); have.set(l.id, p); }
    if (document.body.children[i] !== p) document.body.insertBefore(p, document.body.children[i] || null);
    if (p.textContent !== l.text) p.textContent = l.text;
    p.className = `${l.who}${l.old ? ' old' : ''}${l.wait ? ' wait' : ''}`;
  });
});
app.on('leave', () => { document.body.classList.add('out'); setTimeout(() => { if (document.body.classList.contains('out')) { have.clear(); document.body.replaceChildren(); } }, 170); });
app.send('ready');
