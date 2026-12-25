// The setup of a new PC, with pretend programs and a pretend internet: nothing is installed.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path');
const { EventEmitter } = require('events'), { Setup, MODELS } = require('../src/setup');
const room = () => fs.mkdtempSync(path.join(os.tmpdir(), 'blob-setup-'));
// programs(file, args) says how each one ends: { code, out } or 'gone' or 'hangs'
function make(programs, o = {}) {
  const home = room(), ran = [], told = [];
  const start = (file, args) => { const p = new EventEmitter(); Object.assign(p, { stdout: new EventEmitter(), stderr: new EventEmitter(), killed: false, kill() { p.killed = true; } }); ran.push([path.basename(file), ...args].join(' ')); const r = programs(path.basename(file), args, home); setImmediate(() => { if (r === 'gone') return p.emit('error', Object.assign(new Error('x'), { code: 'ENOENT' })); if (r === 'hangs') return; if (r.out) p.stdout.emit('data', r.out); p.emit('close', r.code || 0); }); return p; };
  const s = new Setup({ program: () => 'claude.exe', start, home, appdata: path.join(home, 'roaming'), local: path.join(home, 'local'), tell: (x) => told.push({ ...x }), ...o }); return { s, ran, told, home };
}
const IN = { out: '{"loggedIn": true}' }, OUT = { code: 1, out: '{"loggedIn": false}' };
const hear = (home) => { for (const m of MODELS) { const d = path.join(home, '.cache', 'speech', m.into, m.as); fs.mkdirSync(d, { recursive: true }); for (const f of m.need) fs.writeFileSync(path.join(d, f), 'x'); } };

test('what is missing: Claude Code, signing in, ears, nothing', async () => {
  let { s } = make(() => 'gone'); assert.equal(await s.look(), 'claude'); ({ s } = make(() => OUT)); assert.equal(await s.look(), 'sign');
  let home; ({ s, home } = make(() => IN)); assert.equal(await s.look(), 'talk'); hear(home); assert.equal(await s.look(), 'done');
  ({ s, home } = make(() => ({ code: 1, out: 'unknown command' }))); hear(home); assert.equal(await s.look(), 'done'); // an older Claude Code can't say
});
test('one after the other: it is installed, then signed in, and each time it goes on by itself', async () => {
  let has = false, signed = false; const { s, ran } = make((f, args) => { if (f === 'powershell.exe') { has = true; return {}; } if (!has) return 'gone'; if (args[1] === 'login') { signed = true; return {}; } return signed ? IN : OUT; });
  await s.look(); await s.go(); assert.equal(s.state.at, 'sign'); assert.ok(ran.some((r) => /^powershell.exe .*https:\/\/claude\.ai\/install\.ps1/.test(r))); await s.go(); assert.equal(s.state.at, 'talk'); assert.equal(s.state.busy, false);
});
test('it says what went wrong, and stays where it was', async () => {
  const { s } = make((f) => (f === 'powershell.exe' ? { code: 1 } : 'gone')); await s.look(); await s.go(); assert.equal(s.state.at, 'claude'); assert.match(s.state.bad, /couldn’t be installed/); assert.equal(s.state.busy, false);
});
test('ears: a Python of its own, four packages, both models in their place, and the packs thrown away', async () => {
  const bytes = Buffer.alloc(300000, 7), asked = [], get = async (u) => { asked.push(u); return new Response(bytes, { headers: { 'content-length': String(bytes.length) } }); };
  const { s, ran, told, home } = make((f, args, h) => {
    if (f === 'claude.exe') return IN; if (f === 'py') return { out: 'True C:\\Python312\\python.exe\r\n' };
    if (args[1] === 'venv') { const d = path.join(args[2], 'Scripts'); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'python.exe'), ''); }
    if (f === 'tar.exe') { const m = MODELS.find((x) => args[1].includes(x.made)), d = path.join(args[3], m.made); fs.mkdirSync(d); for (const n of m.need) fs.writeFileSync(path.join(d, n), 'x'); } return {};
  }, { get });
  await s.look(); assert.equal(s.state.at, 'talk'); await s.go(); assert.equal(s.state.bad, ''); assert.equal(s.state.at, 'done'); assert.deepEqual(asked, MODELS.map((m) => m.url));
  assert.ok(ran.some((r) => r.endsWith('numpy onnxruntime sherpa-onnx faster-whisper'))); assert.ok(told.some((t) => t.part === 1 || /of 0 MB/.test(t.note))); assert.ok(!fs.readdirSync(path.join(home, '.cache', 'speech')).some((f) => f.endsWith('.bz2')));
});
test('a download that breaks off leaves nothing behind', async () => {
  const get = async () => new Response(Buffer.alloc(1000), { headers: { 'content-length': '5000' } }), { s, home } = make((f, args) => { if (f === 'claude.exe') return IN; if (f === 'py') return { out: 'True C:\\p.exe' }; return {}; }, { get });
  await s.look(); await s.go(); assert.match(s.state.bad, /halfway/); assert.deepEqual(fs.readdirSync(path.join(home, '.cache', 'speech')), []); assert.equal(s.state.at, 'talk');
});
test('stop: at once, and what comes after doesn’t count any more', async () => {
  let n = 0; const { s, ran } = make((f, args) => { if (f === 'claude.exe') return args[1] === 'login' ? 'hangs' : OUT; n++; return {}; }); await s.look(); s.go(); await new Promise((r) => setTimeout(r, 20));
  assert.equal(s.state.busy, true); const p = s.proc; s.stop(); assert.equal(s.state.busy, false); assert.ok(p.killed); p.emit('close', 1); await new Promise((r) => setTimeout(r, 20)); assert.equal(s.state.bad, ''); assert.equal(s.state.at, 'sign'); assert.equal(n, 0); assert.ok(ran.length);
});
