// Talking to it. The blob's own window hears the microphone; a small Python program (voice/listen.py) turns the sound into
// words. Everything stays on this PC. While Blob waits for his name the program is always there: does it fall over or does it hang,
// then it is started again, and what you were saying is said to the new one. Without "hey Blob" it leaves when it has had nothing to
// do for a while, so that its memory comes back.
const { spawn } = require('child_process');
const path = require('path');
const { python } = require('./env');

const REST = 4 * 60000, WELL = 60000; // WELL: running this long, it is a program that works
const PAUSES = [500, 3000, 15000, 60000]; // how long it waits before it starts it again; each time it falls over at once, longer
const NEEDS = 'Talking needs a short setup first. It is in Settings, under “Set up”.';

class Ears {
  // slack: how long an answer may take, first while it is still loading and then afterwards
  constructor({ settings, tell, start = spawn, log = () => {}, slack = [90000, 15000], pauses = PAUSES }) {
    Object.assign(this, { settings, tell, start, log, slack, pauses, proc: null, on: false, bits: new Map(), falls: 0, said: [], tried: false });
  }

  run() {
    clearTimeout(this.timer); clearTimeout(this.back);
    if (this.proc) return this.proc;
    // Inside the installed app the voice folder sits next to src, like here.
    const proc = this.proc = this.start(python(), ['-u', path.join(__dirname, '..', 'voice', 'listen.py')], { windowsHide: true, env: { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1' }, stdio: ['pipe', 'pipe', 'pipe'] });
    this.began = Date.now(); this.owes(false); let rest = '', err = '';
    proc.stdout.setEncoding('utf8');
    proc.stdout.on('data', (c) => { rest += c; for (let n = rest.indexOf('\n'); n >= 0; n = rest.indexOf('\n')) { let m; try { m = JSON.parse(rest.slice(0, n)); } catch { m = null; } rest = rest.slice(n + 1); if (m && proc === this.proc) this.hear(m); } });
    proc.stderr.setEncoding('utf8');
    proc.stderr.on('data', (c) => { err = (err + c).slice(-600); });
    proc.stdin.on('error', () => {});
    const gone = () => { if (proc === this.proc) this.fell(err.trim().split('\n').pop()); };
    proc.on('error', gone); proc.on('close', gone);
    return proc;
  }
  say(o) { const p = this.run(); try { p.stdin.write(JSON.stringify(o) + '\n'); } catch {} }
  // It is gone, and nobody sent it away.
  fell(why) {
    this.proc = null; this.owes(false);
    this.falls = Date.now() - this.began > WELL ? 1 : this.falls + 1; if (this.falls < 4) this.log(`the ears fell over${why ? `: ${why}` : ''}`);
    if (this.on && !this.tried) { // you were talking: the new one gets everything you have said so far. Once, for a second time it is no accident
      this.tried = true; const said = this.said; this.say({ do: 'begin' }); for (const o of said) this.say(o); if (this.settings().hey) this.say({ do: 'load' }); if (said.length && said[said.length - 1].do === 'end') this.owes(true); return;
    }
    if (this.on) { this.on = false; this.said = []; this.tell('error', NEEDS); }
    if (this.settings().hey) this.back = setTimeout(() => { if (!this.proc && this.settings().hey) this.listen(); }, this.pauses[Math.min(this.falls, this.pauses.length) - 1]);
  }
  // It has to answer. Does it say nothing at all for that long, then it hangs: away with it, and up again.
  owes(yes) {
    if (!yes) { clearTimeout(this.watch); this.watch = null; return; }
    if (this.watch) return; const p = this.proc;
    this.watch = setTimeout(() => { if (!p || p !== this.proc) return; this.log('the ears hang'); this.fell('no answer'); try { p.kill(); } catch {} }, Date.now() - this.began < WELL ? this.slack[0] : this.slack[1]);
  }

  ready() { if (!this.on) { this.say({ do: 'load', words: true }); this.rest(); } } // you are about to talk: start loading now
  begin() { this.on = true; this.said = []; this.tried = false; this.say({ do: 'begin' }); }
  sound(b64) { if (this.on) this.tells({ do: 'sound', data: b64 }); }
  finish() { if (this.on) { this.tells({ do: 'end' }); this.owes(true); } }
  tells(o) { this.said.push(o); this.say(o); }
  cancel() { if (this.on) { this.on = false; this.said = []; this.owes(false); this.say({ do: 'cancel' }); this.rest(); } }
  // A few words heard while nobody was talking to it: was it "hey Blob"? While it speaks itself: was it "stop"?
  // last: that was all of it, nothing more comes under this number.
  // sure, began: what the window knows about it (float.js), kept until the words are there.
  maybe(b64, id, talking, last, { sure = true, began = id } = {}) { this.bits.set(id, { sure, began }); if (this.bits.size > 20) this.bits.delete(this.bits.keys().next().value);
    if (!this.proc && this.falls > 2) return; // it keeps falling over: not again for every sound in the room
    this.say({ do: 'name', data: b64, id, talking, last: last !== false }); this.owes(true); }
  listen() { this.say({ do: 'load' }); this.rest(); } // it is going to listen for its name: have that ready

  hear(m) {
    if (m.partial === undefined) this.owes(false);
    if (m.name !== undefined) { this.rest(); if (m.stop) this.tell('stop', { text: m.text }); else if (m.name) this.tell('called', { from: m.id }); else if (m.text !== undefined) { const { sure, began } = this.bits.get(m.id) || {}; this.tell('over', { text: m.text, from: began ?? m.id, sure: sure !== false }); } return; }
    if (!this.on) return;
    if (m.partial !== undefined) this.tell('partial', m.partial, !!m.faint);
    else if (m.text !== undefined) { this.on = false; this.said = []; this.rest(); this.tell('text', m.text, m.maybe || ''); }
    else if (m.error) { this.on = false; this.said = []; this.rest(); this.tell('error', /No module|No such file|not exist|not found/i.test(m.error) ? NEEDS : m.error); }
  }
  // While he listens for his name it stays; otherwise it leaves after a few minutes.
  rest() { clearTimeout(this.timer); if (!this.settings().hey) this.timer = setTimeout(() => this.end(), REST); }
  end() { const p = this.proc; this.proc = null; this.on = false; this.said = []; clearTimeout(this.timer); clearTimeout(this.back); this.owes(false); if (p) { try { p.stdin.end(); } catch {} try { p.kill(); } catch {} } }
}

module.exports = { Ears, NEEDS };
