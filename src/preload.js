// The only bridge between the pages and the app: a page can send a word with some data, and hear one back.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('app', {
  send: (what, data) => ipcRenderer.send('blob', what, data),
  on: (what, then) => ipcRenderer.on('blob:' + what, (e, data) => then(data)),
});
