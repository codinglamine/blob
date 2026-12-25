// electron -r tests/ghost.js . : a test nobody sees. Its windows are there, but clear as air, never in front, and an error is
// written down instead of shown in a box. For when the PC is being used.
const { BrowserWindow, dialog } = require('electron'), w = BrowserWindow.prototype, quietly = w.showInactive;
w.showInactive = w.show = function show() { this.setOpacity(0); this.setIgnoreMouseEvents(true); quietly.call(this); };
w.focus = w.moveTop = () => {};
dialog.showErrorBox = (a, b) => { console.log('ERROR', a, b); process.exit(1); };
// You may be away from the computer while the tests run. Blob shouldn't fall asleep in them because of that.
require('electron').app.whenReady().then(() => { require('electron').powerMonitor.getSystemIdleTime = () => 0; });
