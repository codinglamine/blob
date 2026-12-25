// Talking to it. The blob's own window hears the microphone; a small Python program (voice/listen.py) turns the sound into
// words. Everything stays on this PC, and the program leaves when it has had nothing to do for a while, so that its memory
// comes back. While it waits for its name only a tiny listener stays awake.
const { spawn } = require('child_process');
const path = require('path');
const { python } = require('./env');

const REST = 4 * 60000, NEEDS = 'Talking needs a short setup first. It is in Settings, under “Set up”.';

class Ears {
  constructor({ settings, tell, start = spawn }) { Object.assign(this, { settings, tell, start }); this.proc = null; this.on = false; this.bits = new Map(); }

  run() {
    clearTimeout(this.timer);
    if (this.proc) return this.proc;
    // Inside the installed app the voice folder sits next to src, like here.
    const proc = this.proc = this.start(python(), ['-u', path.join(__dirname, '..', 'voice', 'listen.py')], { windowsHide: true, env: { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1' }, stdio: ['pipe', 'pipe', 'pipe'] });
    const began = Date.now(); let rest = '', err = '';
    proc.stdout.setEncoding('utf8');
    proc.stdout.on('data', (c) => { rest += c; for (let n = rest.indexOf('\n'); n >= 0; n = rest.indexOf('\n')) { let m; try { m = JSON.parse(rest.slice(0, n)); } catch { m = null; } rest = rest.slice(n + 1); if (m && proc === this.proc) this.hear(m); } });
    proc.stderr.setEncoding('utf8');
    proc.stderr.on('data', (c) => { err = (err + c).slice(-600); });
    proc.stdin.on('error', () => {});
    const gone = () => { if (proc !== this.proc) return; this.proc = null; if (this.settings().hey && !this.on && Date.now() - began > 20000) setTimeout(() => { if (!this.proc && this.settings().hey) this.listen(); }, 2000); // it fell over: up again
      if (this.on) { this.on = false; this.tell('error', NEEDS); } };
    proc.on('error', gone); proc.on('close', gone);
    return proc;
  }
  say(o) { const p = this.run(); try { p.stdin.write(JSON.stringify(o) + '\n'); } catch {} }

  ready() { if (!this.on) { this.say({ do: 'load', words: true }); this.rest(); } } // you are about to talk: start loading now
  begin() { this.on = true; this.say({ do: 'begin' }); }
  sound(b64) { if (this.on) this.say({ do: 'sound', data: b64 }); }
  finish() { if (this.on) this.say({ do: 'end' }); }
  cancel() { if (this.on) { this.on = false; this.say({ do: 'cancel' }); this.rest(); } }
  // A few words heard while nobody was talking to it: was it "hey Blob"? While it speaks itself: was it "stop"?
  // last: that was all of it, nothing more comes under this number.
  // sure, began: what the window knows about it (float.js), kept until the words are there.
  maybe(b64, id, talking, last, { sure = true, began = id } = {}) { this.bits.set(id, { sure, began }); if (this.bits.size > 20) this.bits.delete(this.bits.keys().next().value); this.say({ do: 'name', data: b64, id, talking, last: last !== false }); }
  listen() { this.say({ do: 'load' }); this.rest(); } // it is going to listen for its name: have that ready

  hear(m) {
    if (m.name !== undefined) { this.rest(); if (m.stop) this.tell('stop', { text: m.text }); else if (m.name) this.tell('called', { from: m.id }); else if (m.text !== undefined) { const { sure, began } = this.bits.get(m.id) || {}; this.tell('over', { text: m.text, from: began ?? m.id, sure: sure !== false }); } return; }
    if (!this.on) return;
    if (m.partial !== undefined) this.tell('partial', m.partial, !!m.faint);
    else if (m.text !== undefined) { this.on = false; this.rest(); this.tell('text', m.text, m.maybe || ''); }
    else if (m.error) { this.on = false; this.rest(); this.tell('error', /No module|No such file|not exist|not found/i.test(m.error) ? NEEDS : m.error); }
  }
  // While it listens for its name it stays; otherwise it leaves after a few minutes.
  rest() { clearTimeout(this.timer); if (!this.settings().hey) this.timer = setTimeout(() => this.end(), REST); }
  end() { const p = this.proc; this.proc = null; this.on = false; clearTimeout(this.timer); if (p) { try { p.stdin.end(); } catch {} try { p.kill(); } catch {} } }
}

module.exports = { Ears, NEEDS };
