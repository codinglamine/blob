const c = document.body.classList; let up = 0;
app.on('pointer', ({ on, press }) => { if (on !== undefined) c.toggle('on', on); if (!press) return; c.remove('ring'); void document.body.offsetWidth; c.add('ring', 'down'); clearTimeout(up); up = setTimeout(() => c.remove('down'), 110); });
app.send('ready');
