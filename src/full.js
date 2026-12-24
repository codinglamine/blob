// Is something in full screen on the screen where Blob is? voice/full.py looks, this listens to it. Without Python on the PC
// the answer is simply always no.
const { spawn } = require('child_process');
const path = require('path');
const { python } = require('./env');

class Full {
  constructor({ tell, start = spawn }) { Object.assign(this, { tell, start }); this.areas = []; this.tries = 0; this.first = new Promise((done) => { this.known = done; }); } // first: it has looked once
  run() {
    const p = this.proc = this.start(python(), ['-I', '-S', '-u', path.join(__dirname, '..', 'voice', 'full.py')], { windowsHide: true, env: { ...process.env, BLOB_EXE: process.execPath }, stdio: ['pipe', 'pipe', 'ignore'] });
    let rest = ''; p.stdout.setEncoding('utf8'); p.stdin.on('error', () => {});
    p.stdout.on('data', (c) => { rest += c; for (let n = rest.indexOf('\n'); n >= 0; n = rest.indexOf('\n')) { try { this.areas = JSON.parse(rest.slice(0, n)).full || []; this.known(); this.tell(); } catch {} rest = rest.slice(n + 1); } });
    let over = false; const gone = () => { if (over || p !== this.proc) return; over = true; this.proc = null; this.known(); if (this.areas.length) { this.areas = []; this.tell(); } if (++this.tries < 4) setTimeout(() => { if (!this.proc && !this.done) this.run(); }, 5000).unref(); };
    p.on('error', gone); p.on('close', gone);
  }
  on([left, top]) { return this.areas.some((a) => Math.abs(a[0] - left) < 3 && Math.abs(a[1] - top) < 3); } // is the screen that begins there taken?
  end() { this.done = true; const p = this.proc; this.proc = null; if (p) { try { p.stdin.end(); p.kill(); } catch {} } }
}
module.exports = { Full };
