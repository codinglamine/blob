// The line to Blob's hands (hands.ps1): one small Windows program that knows the windows, the mouse and the keyboard. It is started
// when it is needed and leaves after two quiet minutes. Nobody but driver.js (computer use) and apps.js (open, switch) asks it for things.
const { spawn } = require('child_process');
const path = require('path');
const REST = 120000;
class Hands {
  constructor({ start = spawn, real = true, log = () => {} } = {}) { Object.assign(this, { start, real, log }); this.waits = new Map(); this.n = 0; this.proc = null; }
  run() {
    if (this.proc) return this.proc;
    const proc = this.proc = this.start('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'hands.ps1')], { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] }); let rest = '';
    proc.stdout.setEncoding('utf8'); proc.stdin.on('error', () => {});
    proc.stdout.on('data', (c) => { rest += c; for (let n = rest.indexOf('\n'); n >= 0; n = rest.indexOf('\n')) { let m = null; try { m = JSON.parse(rest.slice(0, n)); } catch {} rest = rest.slice(n + 1); const w = m && this.waits.get(m.id); if (w) { this.waits.delete(m.id); w(m); } } });
    const gone = () => { if (proc !== this.proc) return; this.proc = null; for (const w of this.waits.values()) w(null); this.waits.clear(); }; proc.on('error', gone); proc.on('close', gone);
    return proc;
  }
  warm() { if (this.real) this.ask({ do: 'windows' }); } // it takes a second to start, so it may begin while you are still talking
  // Null when it didn't answer. The first time it has to start, which takes a second or two.
  ask(o, longest = 12000) {
    if (!this.real) return Promise.resolve(null);
    clearTimeout(this.timer); this.timer = setTimeout(() => this.end(), REST); if (this.timer.unref) this.timer.unref();
    return new Promise((yes) => { const id = ++this.n, late = setTimeout(() => { this.waits.delete(id); yes(null); }, longest); this.waits.set(id, (m) => { clearTimeout(late); if (m && m.error) this.log(`hands, ${o.do}: ${m.error}`); yes(m); }); try { this.run().stdin.write(JSON.stringify({ ...o, id }) + '\n'); } catch { yes(null); } });
  }
  end() { const p = this.proc; this.proc = null; clearTimeout(this.timer); for (const w of this.waits.values()) w(null); this.waits.clear(); if (p) { try { p.stdin.end(); } catch {} setTimeout(() => { try { p.kill(); } catch {} }, 400).unref(); } }
}
module.exports = { Hands };
