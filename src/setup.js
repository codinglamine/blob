// What Blob needs on a new PC, and how somebody gets it without opening a terminal: Claude Code, being signed in there, and (only if you
// want to talk with him) a Python of his own with four packages and two speech models. Nothing is fetched before you press the button,
// and the window (ui/setup.js) says what it is and where it comes from.
//
//   at: 'claude' it isn't there   'sign' you aren't signed in   'talk' he can't hear yet   'done'
//   busy: something is going on   note: what   part: how far, 0 to 1, or null when nobody knows   bad: what went wrong
const { spawn } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const { forClaude } = require('./env');

const FROM = 'https://github.com/k2-fsa/sherpa-onnx/releases/download', EAR = 'sherpa-onnx-kws-zipformer-gigaspeech-3.3M-2024-01-01', BIG = 'sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8';
const MODELS = [
  { name: 'Speech model', url: `${FROM}/asr-models/${BIG}.tar.bz2`, into: '', made: BIG, as: 'parakeet-v3', need: ['encoder.int8.onnx', 'decoder.int8.onnx', 'joiner.int8.onnx', 'tokens.txt'] },
  { name: 'The ear for “hey Blob”', url: `${FROM}/kws-models/${EAR}.tar.bz2`, into: 'kws', made: EAR, as: EAR, need: ['tokens.txt'] },
];
const PACKAGES = ['numpy', 'onnxruntime', 'sherpa-onnx', 'faster-whisper'], ROOM = 2.5e9, mb = (n) => Math.round(n / 1e6);
const OLD = 'import sys; print(sys.version_info >= (3, 10), sys.executable)';

class Setup {
  constructor({ program, tell = () => {}, start = spawn, get = fetch, plan = () => false, home = os.homedir(), appdata = process.env.APPDATA || '', local = process.env.LOCALAPPDATA || '', windows = process.env.SystemRoot || 'C:\\Windows' }) {
    Object.assign(this, { program, tell, start, get, plan, windows, local, speech: path.join(home, '.cache', 'speech'), own: path.join(appdata, 'Blob', 'python') });
    this.state = { at: 'done', busy: false, note: '', part: null, bad: '' }; this.proc = null; this.off = null; this.job = null;
  }
  set(more) { Object.assign(this.state, more); this.tell(this.state); }

  // A program, from beginning to end. It gives back how it ended and what it wrote; it never throws.
  run(file, args, env) {
    return new Promise((done) => {
      let out = '', p; try { p = this.start(file, args, { windowsHide: true, cwd: os.tmpdir(), stdio: ['ignore', 'pipe', 'pipe'], ...(env ? { env } : null) }); } catch (e) { return done({ code: -1, out: '', gone: /ENOENT/.test(e.code || e.message) }); }
      this.proc = p; const hear = (c) => { out = (out + c).slice(-4000); }; p.stdout.on('data', hear); p.stderr.on('data', hear);
      const end = (r) => { if (this.proc === p) this.proc = null; done(r); }; p.on('error', (e) => end({ code: -1, out, gone: e.code === 'ENOENT' })); p.on('close', (code) => end({ code, out }));
    });
  }

  // --- What is there already ---------------------------------------------------------------------------------
  async signed() { // 'no', 'out' or 'in'. An older Claude Code can't say: then nobody is bothered with it
    const r = await this.run(this.program(), ['auth', 'status'], forClaude({}, this.plan())); if (r.gone) return 'no';
    try { return JSON.parse(r.out.slice(r.out.indexOf('{'), r.out.lastIndexOf('}') + 1)).loggedIn === false ? 'out' : 'in'; } catch { return 'in'; }
  }
  lacks() { return MODELS.filter((m) => m.need.some((f) => !fs.existsSync(path.join(this.speech, m.into, m.as, f)))); }
  hears() { return !this.lacks().length; }
  async look() { const c = await this.signed(); this.set({ at: c === 'no' ? 'claude' : c === 'out' ? 'sign' : this.hears() ? 'done' : 'talk', busy: false, note: '', part: null }); return this.state.at; }

  // --- Doing it ---------------------------------------------------------------------------------------------
  async go() { // the button
    const how = { claude: 'getClaude', sign: 'signIn', talk: 'getEars' }[this.state.at]; if (this.state.busy || !how) return;
    const job = this.job = { over: false }; this.set({ busy: true, bad: '', part: null, note: '' });
    let bad = ''; try { bad = await this[how](job); } catch (e) { bad = e.message || 'That didn’t work. Try again.'; }
    if (job.over) return; this.off = null; if (bad) return void this.set({ busy: false, note: '', part: null, bad }); await this.look();
  }
  stop() { // what was fetched halfway is thrown away; what is there already stays
    if (!this.state.busy) return; this.job.over = true; if (this.off) this.off.abort(); const p = this.proc; if (p) try { p.kill(); } catch {} this.set({ busy: false, note: '', part: null });
  }

  async getClaude() {
    this.set({ note: 'Getting it from claude.ai' });
    const r = await this.run(path.join(this.windows, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'), ['-NoProfile', '-Command', 'irm https://claude.ai/install.ps1 | iex']);
    return (await this.signed()) === 'no' ? (r.code ? 'It couldn’t be installed. Is there internet? You can also get it yourself from claude.com/claude-code.' : 'It was installed, but it can’t be found yet. Restart Blob and look again.') : '';
  }

  async signIn() {
    this.set({ note: 'Waiting for your browser' }); const r = await this.run(this.program(), ['auth', 'login'], forClaude({}, this.plan()));
    return (await this.signed()) === 'in' ? '' : r.code ? 'Signing in didn’t work. Try again.' : 'You aren’t signed in yet. Try again.';
  }

  async getEars(job) {
    const room = await fs.promises.statfs(path.parse(this.speech).root).catch(() => null); if (room && room.bavail * room.bsize < ROOM) return 'There isn’t enough room on this PC: it needs about 2.5 GB free.';
    const own = path.join(this.own, 'Scripts', 'python.exe'), halt = () => { if (job.over) throw new Error('stopped'); };
    if (!fs.existsSync(own)) {
      this.set({ note: 'Looking for Python' }); let py = await this.python(job); halt();
      if (!py) { this.set({ note: 'Getting Python 3.12' }); await this.run('winget', ['install', '-e', '--id', 'Python.Python.3.12', '--scope', 'user', '--silent', '--accept-package-agreements', '--accept-source-agreements', '--disable-interactivity']); halt(); py = await this.python(job); if (!py) return 'Python couldn’t be installed. Get it from python.org and try again.'; }
      this.set({ note: 'Making a place for it' }); const v = await this.run(py, ['-m', 'venv', this.own]); halt(); if (v.code) return 'Python couldn’t make its own folder. Try again.';
    }
    this.set({ note: 'Getting four packages' }); const p = await this.run(own, ['-m', 'pip', 'install', '--quiet', '--disable-pip-version-check', ...PACKAGES]); halt(); if (p.code) return 'The packages couldn’t be installed. Is there internet?';
    for (const m of this.lacks()) { await this.fetch(m); halt(); }
    this.set({ note: 'Trying it out', part: null }); const t = await this.run(own, ['-c', 'import numpy, onnxruntime, sherpa_onnx, faster_whisper']); halt(); return t.code ? 'It is all there, but it doesn’t start. Try again.' : '';
  }
  // A Python that is really there: Windows has a python.exe that only opens the Store.
  async python(job) {
    const mine = path.join(this.local, 'Programs', 'Python'), found = fs.existsSync(mine) ? fs.readdirSync(mine).filter((d) => /^Python3\d+$/.test(d)).map((d) => [path.join(mine, d, 'python.exe')]) : [];
    for (const [file, ...more] of [['py', '-3'], ['python'], ...found]) { const r = await this.run(file, [...more, '-c', OLD]), at = /^True (.+)$/m.exec(r.out); if (!r.code && at) return at[1].trim(); if (job.over) return ''; } return '';
  }
  // One of the models: fetched in a file beside where it belongs, unpacked there, and only then given its name.
  async fetch(m) {
    const into = path.join(this.speech, m.into), pack = path.join(into, m.made + '.tar.bz2'); fs.mkdirSync(into, { recursive: true }); this.set({ note: m.name, part: 0 }); this.off = new AbortController();
    const r = await this.get(m.url, { signal: this.off.signal, headers: { 'user-agent': 'desktop-study-helper/1.0' } }); if (!r.ok || !r.body) throw new Error('The download didn’t start. Is there internet?');
    const all = Number(r.headers.get('content-length')) || 0, file = fs.createWriteStream(pack); let has = 0, told = 0;
    try {
      for await (const c of r.body) { has += c.length; if (!file.write(c)) await new Promise((done) => file.once('drain', done)); const now = Date.now(); if (now - told > 200) { told = now; this.set({ note: all ? `${m.name}, ${mb(has)} of ${mb(all)} MB` : `${m.name}, ${mb(has)} MB`, part: all ? has / all : null }); } }
      await new Promise((done, no) => { file.on('error', no); file.end(done); }); if (all && has !== all) throw new Error('The download stopped halfway. Try again.');
      this.set({ note: 'Unpacking', part: null }); const t = await this.run(path.join(this.windows, 'System32', 'tar.exe'), ['-xf', pack, '-C', into]); if (t.code) throw new Error('It couldn’t be unpacked. Try again.');
      if (m.made !== m.as && !fs.existsSync(path.join(into, m.as))) fs.renameSync(path.join(into, m.made), path.join(into, m.as));
    } finally { file.destroy(); fs.rmSync(pack, { force: true }); }
  }
}

module.exports = { Setup, MODELS };
