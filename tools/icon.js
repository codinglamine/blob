// Draws assets/blob.ico from the blob itself:  electron tools/icon.js
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const { makeIco } = require('./win/make-ico');
const ui = (f) => fs.readFileSync(path.join(__dirname, '..', 'src', 'ui', f), 'utf8');
app.whenReady().then(async () => {
  const w = new BrowserWindow({ show: false, width: 400, height: 400 });
  await w.loadURL('about:blank');
  const url = await w.webContents.executeJavaScript(`${ui('liquid.js')};(() => { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 1024; g.scale(1024 / 48, 1024 / 48); g.fillStyle = BLOB_COLORS.blue; g.fill(new Path2D(new Liquid('drop').path(24, 24, 22.6))); g.fillStyle = '#0c0c0e'; for (const x of [17.4, 30.6]) { g.beginPath(); g.ellipse(x, 23.4, 3.2, 5.2, 0, 0, 7); g.fill(); } return c.toDataURL(); })()`);
  const png = path.join(__dirname, '..', 'assets', 'blob.png'); fs.writeFileSync(png, Buffer.from(url.split(',')[1], 'base64')); makeIco(png, png.replace('.png', '.ico')); app.exit(0);
});
