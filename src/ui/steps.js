// The steps, each with the moment it is landed on (42% of its animation).
app.on('show', ({ treads, color }) => {
  document.body.style.setProperty('--c', color); // its own deeper tone
  document.body.replaceChildren(...treads.map((t) => { const i = document.createElement('i'); i.style.cssText = `left:${t.x}px;top:${t.y}px;--w:${t.w}px;--at:${Math.round(t.at - 320)}ms`; return i; }));
});
app.send('ready');
