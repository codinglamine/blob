app.on('frame', ({ on, color, dark }) => { document.documentElement.dataset.scheme = dark ? 'dark' : 'light'; document.documentElement.style.setProperty('--it', color); for (const e of document.querySelectorAll('i, p')) e.classList.toggle('on', on); });
app.send('ready');
