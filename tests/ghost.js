// electron -r tests/ghost.js . : a test nobody sees. Its windows are there, but clear as air, never in front, and an error is
// written down instead of shown in a box. For when the PC is being used.
const { BrowserWindow, dialog } = require('electron'), w = BrowserWindow.prototype, quietly = w.showInactive;
w.showInactive = w.show = function show() { this.setOpacity(0); this.setIgnoreMouseEvents(true); quietly.call(this); };
w.focus = w.moveTop = () => {};
dialog.showErrorBox = (a, b) => { console.log('ERROR', a, b); process.exit(1); };
// You may be away from the computer while the tests run. Blob shouldn't fall asleep in them because of that.
require('electron').app.whenReady().then(() => { require('electron').powerMonitor.getSystemIdleTime = () => 0; });
// And it never hears the room: the microphone is a file with a whisper of noise, unless the test brings a recording of its own.
{ const { app } = require('electron'), fs = require('fs'), path = require('path'), sound = 'use-file-for-fake-audio-capture';
  if (!app.commandLine.hasSwitch(sound)) {
    const n = 48000 * 10, file = path.join(require('os').tmpdir(), 'blob-quiet-room.wav'), b = Buffer.alloc(44 + n * 2);
    b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(48000, 24); b.writeUInt32LE(96000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
    for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.random() * 4 - 2), 44 + i * 2); fs.writeFileSync(file, b); app.commandLine.appendSwitch(sound, file);
  }
  app.commandLine.appendSwitch('use-fake-device-for-media-stream'); }
// Nor does it ever see your screen: what it photographs is a plain grey sheet. SCREEN=1 when a test really is about that.
if (!process.env.SCREEN) { const { desktopCapturer, nativeImage, screen } = require('electron');
  desktopCapturer.getSources = async ({ thumbnailSize: { width, height } }) => { const w = Math.max(1, width), h = Math.max(1, height), pic = nativeImage.createFromBitmap(Buffer.alloc(w * h * 4, 200), { width: w, height: h }); return screen.getAllDisplays().map((d) => ({ id: `screen:${d.id}:0`, name: 'A test', display_id: String(d.id), thumbnail: pic })); }; }
