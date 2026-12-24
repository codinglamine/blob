// Films the website for a post: 60 pictures for every second, each one made when it is ready, so nothing can stutter.
//   W=1080 H=1350 TO=out/film/blob-post.mp4 electron tools/film        (the site must be served on SITE)
// How: clock.js gives the page a clock of its own that stands still between two pictures. script.js says what happens when.
const { app, BrowserWindow } = require('electron'), fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const W = +(process.env.W || 1080), H = +(process.env.H || 1350), ZOOM = +(process.env.ZOOM || 2), FPS = 60, SITE = process.env.SITE || 'http://127.0.0.1:8791/site/index.html', to = path.resolve(process.env.TO || 'out/film/blob-post.mp4'), only = process.env.AT ? process.env.AT.split(',').map(Number) : null;
app.whenReady().then(async () => {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  const w = new BrowserWindow({ width: W, height: H, frame: false, thickFrame: false, enableLargerThanScreen: true, show: false, webPreferences: { offscreen: true, backgroundThrottling: false, contextIsolation: false, nodeIntegration: false, sandbox: false, zoomFactor: ZOOM, preload: path.join(__dirname, 'clock.js') } }), c = w.webContents; w.setMinimumSize(W, H); w.setBounds({ x: 0, y: 0, width: W, height: H });
  c.on('console-message', (e) => { if (!/Security/.test(e.message)) console.log('PAGE', e.message, e.lineNumber); }); c.setFrameRate(60);
  await c.loadURL(SITE); c.setZoomFactor(ZOOM); await c.insertCSS(fs.readFileSync(path.join(__dirname, 'film.css'), 'utf8')); await c.executeJavaScript('document.fonts.ready.then(() => { dispatchEvent(new Event("resize")); return innerWidth + "x" + innerHeight; })').then((s) => console.log('page', s));
  const long = await c.executeJavaScript(fs.readFileSync(path.join(__dirname, 'script.js'), 'utf8')), frames = Math.round(long * FPS); console.log('seconds', long);
  const silent = to.replace('.mp4', '.silent.mp4'), ff = only ? null : spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'bgra', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', silent], { stdio: ['pipe', 'inherit', 'inherit'] });
  const t0 = Date.now(); let image = null, late = 0; c.on('paint', (e, dirty, img) => { if (!img.isEmpty()) image = img; });
  for (let f = 0; f < frames; f++) {
    await c.executeJavaScript(`film.step(${f / FPS})`); if (only && !only.some((t) => Math.abs(t - f / FPS) < 0.5 / FPS)) continue;
    image = null; c.invalidate(); for (let n = 0; !image && n < 400; n++) await new Promise((r) => setTimeout(r, 2)); if (!image) { image = await c.capturePage(); late++; }
    if (only) fs.writeFileSync(to.replace('.mp4', `-${(f / FPS).toFixed(2).padStart(5, '0')}.png`), image.toPNG());
    else if (!ff.stdin.write(image.toBitmap())) await new Promise((r) => ff.stdin.once('drain', r));
    if (f % 300 === 0) console.log('picture', f, 'of', frames, Math.round((Date.now() - t0) / 1000) + ' s');
  }
  const wav = Buffer.from(await c.executeJavaScript('film.sound()'), 'base64'), sound = to.replace('.mp4', '.wav'); fs.writeFileSync(sound, wav);
  if (ff) { ff.stdin.end(); await new Promise((r) => ff.on('close', r)); await new Promise((r) => spawn('ffmpeg', ['-y', '-loglevel', 'error', '-i', silent, '-i', sound, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', to], { stdio: 'inherit' }).on('close', r)); fs.rmSync(silent); }
  console.log('late', late, JSON.stringify(image && image.getSize())); console.log('done in', Math.round((Date.now() - t0) / 1000), 's', to); app.exit(0);
});
