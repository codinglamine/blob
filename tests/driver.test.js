const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const { Driver, weigh, stepIn, codes, useScreen } = require('../src/driver'), { appOf, fit, Apps } = require('../src/apps'), { appIn, handsIn, clean } = require('../src/marks');

// A pretend Claude that takes these steps, and pretend hands that write down what they were told.
function pretend(steps, { front = { id: 7, title: 'Letter', exe: 'notepad' }, yes = true, secret = false, under } = {}) {
  const did = [], asked = [], said = []; let cursor = [500, 500], n = 0;
  const hands = { ask: async (o) => { if (o.do === 'front') return { front, cursor, under, secret }; did.push(o); if (o.x !== undefined) cursor = [o.x2 || o.x, o.y2 || o.y]; return { cursor, ok: true }; } };
  const run = ({ each }) => new Promise((ok, no) => { const end = (v, e) => (e ? no(e) : ok(v)), more = (words) => { said.push(words); const s = steps[n++]; setTimeout(() => each({ type: 'result', result: typeof s === 'string' ? s : JSON.stringify(s || { do: 'done', say: 'Ready' }) }, end, more), 0); }; more('go'); });
  const d = new Driver({ hands, run, open: async (name) => (name === 'Word' ? { how: 'open' } : null), tell() {}, confirm: async (what) => { asked.push(what); return yes; }, cursor: () => cursor, see: async () => ({ data: 'x', type: 'image/jpeg', size: { width: 1000, height: 500 }, at: (x, y) => ({ x: x * 2, y: y * 2 }) }) });
  d.pause = () => new Promise((y) => setTimeout(y, 0)); return { d, did, asked, said, move: (c) => { cursor = c; } };
}

test('it does the steps, in the real dots of the screen, and says what came of it', async () => {
  const { d, did, asked } = pretend([{ do: 'click', x: 100, y: 50, on: 'Title', say: 'a' }, { do: 'type', text: 'Hello', say: 'b' }, { do: 'key', keys: 'ctrl+s', say: 'c' }, { do: 'scroll', x: 10, y: 10, by: 99 }, { do: 'done', say: 'Saved.' }]);
  assert.deepEqual(await d.go('Write hello'), { say: 'Saved.', ok: true });
  assert.deepEqual(did.map((o) => o.do), ['click', 'type', 'press', 'wheel']); assert.deepEqual([did[0].x, did[0].y, did[2].keys, did[3].by], [200, 100, [0x11, 83], 10]); assert.deepEqual(asked, []); assert.equal(d.on, false);
});
test('it asks before it sends, and a no is a no', async () => {
  const a = pretend([{ do: 'click', x: 1, y: 1, on: 'Send' }, { do: 'done', say: 'Sent.' }]); assert.equal((await a.d.go('x')).ok, true); assert.equal(a.asked.length, 1); assert.equal(a.did.filter((o) => o.do === 'click').length, 1);
  const b = pretend([{ do: 'click', x: 1, y: 1, on: 'Send' }, { do: 'done', say: 'Sent.' }], { yes: false }); assert.equal((await b.d.go('x')).ok, false); assert.equal(b.did.filter((o) => o.do === 'click').length, 0);
  const c = pretend([{ do: 'key', keys: 'enter' }], { front: { id: 1, title: 'Chat', exe: 'Discord' }, yes: false }); await c.d.go('x'); assert.equal(c.asked.length, 1); assert.equal(c.did.length, 0);
  const d = pretend([{ do: 'click', x: 1, y: 1, on: 'the round button', final: true }], { yes: false }); await d.d.go('x'); assert.equal(d.did.length, 0); // Claude itself says it can't be undone
});
test('money, passwords and dangerous programs: never, whatever it is told', async () => {
  for (const [step, more] of [[{ do: 'click', x: 1, y: 1, on: 'Pay €12' }], [{ do: 'click', x: 1, y: 1, on: 'Acheter' }], [{ do: 'type', text: 'x' }, { secret: true }], [{ do: 'click', x: 1, y: 1, on: 'x' }, { under: { exe: 'WindowsTerminal' } }], [{ do: 'type', text: 'x' }, { front: { id: 1, title: 'x', exe: 'KeePassXC' } }], [{ do: 'key', keys: 'win+r' }], [{ do: 'app', name: 'Windows PowerShell' }]]) {
    const { d, did, asked } = pretend([step, { do: 'done', say: 'Done' }], more); const r = await d.go('x'); assert.equal(r.ok, false, JSON.stringify(step)); assert.equal(did.length + asked.length, 0, JSON.stringify(step));
  }
});
test('you stop it: with the mouse, or with stop', async () => {
  const a = pretend([{ do: 'click', x: 1, y: 1, on: 'a' }, { do: 'click', x: 1, y: 1, on: 'b' }, { do: 'click', x: 1, y: 1, on: 'c' }]); const run = a.d.act.bind(a.d); a.d.act = async (s) => { if (s.on === 'b') a.move([900, 900]); return run(s); };
  await assert.rejects(a.d.go('x'), /moved the mouse/); assert.equal(a.did.length, 1);
  const b = pretend([{ do: 'wait' }, { do: 'click', x: 1, y: 1, on: 'a' }]); b.d.act = async () => { b.d.stop(); return ''; }; await assert.rejects(b.d.go('x'), (e) => e.stopped === true); assert.equal(b.did.length, 0);
});
test('it gives up in time, and nonsense isn’t a step', async () => {
  const a = pretend(Array(60).fill({ do: 'scroll', x: 1, y: 1, by: 1 })); const r = await a.d.go('x'); assert.equal(r.ok, false); assert.equal(a.did.length, 30);
  const b = pretend(['I would click', 'Sure!', 'hm']); await assert.rejects(b.d.go('x'), /lost track/);
  assert.equal(stepIn('{"do":"click","x":"3"}'), null); assert.equal(stepIn('{"do":"run","cmd":"x"}'), null); assert.equal(codes('ctrl+foo'), null); assert.equal(weigh({ do: 'click', on: 'Sender name' }, { exe: 'x' }), '');
});
test('which program you mean', async () => {
  assert.deepEqual(['Open Spotify', 'hey can you open vs code please', 'switch to Word', 'ouvre Discord', 'open it', 'start a timer', 'show me the answer', 'what is open today?'].map((t) => (appOf(t) || {}).name), ['spotify', 'vs code', 'word', 'discord', undefined, undefined, undefined, undefined]);
  assert.ok(fit('Visual Studio Code', 'vs code') === 100 && fit('Steam', 'steam') === 100 && fit('Notion Calendar', 'notion') < 100 && fit('WordPad', 'word') < 60 && fit('Spotify', 'the top left') === 0);
  const began = [], fronts = [], hands = { ask: async (o) => (o.do === 'apps' ? { apps: [{ name: 'Notion', id: 'n' }, { name: 'Word', id: 'w' }, { name: 'Help', id: 'https://x' }] } : o.do === 'windows' ? { windows: [{ id: 1, title: 'Notion Calendar', exe: 'Notion Calendar' }, { id: 2, title: 'Essay.docx - Word', exe: 'WINWORD' }] } : (fronts.push(o.window), { ok: true })) }, a = new Apps({ hands, start: (id) => began.push(id) });
  assert.deepEqual(await a.open('notion'), { how: 'open', name: 'Notion' }); assert.deepEqual(await a.open('word'), { how: 'there', name: 'Word' }); assert.deepEqual([began, fronts], [['n'], [2]]); assert.equal(await a.open('help'), null); assert.equal(await a.open('the biology pdf'), null);
});
test('the marks for it never reach your eyes, and the prompt only has them when it is on', () => {
  const t = 'I’m on it. {{hands In Word, make the title bold}}'; assert.equal(handsIn(t), 'In Word, make the title bold'); assert.equal(clean(t).trim(), 'I’m on it.'); assert.equal(clean('Okay {{han').trim(), 'Okay'); assert.equal(appIn('Sure {{app Word}}'), 'Word');
  assert.ok(useScreen('use my screen to rename this chapter') && useScreen('utilise mon écran pour renommer ce chapitre') && !useScreen('what is on my screen') && !useScreen('how do I use my computer'));
  const { Brain } = require('../src/brain'), of = (hands) => { let args = null; const b = new Brain({ settings: () => ({ hands, steps: true, files: true, character: 'sunny', model: 'balanced', hints: true }), friends: () => ({}), notes: () => '', timers: () => '', accounts: () => [], tell() {}, program: () => 'claude', start: (p, a) => { args = a; const { EventEmitter } = require('node:events'), io = () => Object.assign(new EventEmitter(), { setEncoding() {}, write() {}, end() {} }); return Object.assign(new EventEmitter(), { stdout: io(), stderr: io(), stdin: io(), kill() {} }); } }); b.warm(); return require('node:fs').readFileSync(args[args.indexOf('--system-prompt-file') + 1], 'utf8'); };
  const on = of(true), off = of(false); assert.match(on, /\{\{hands TASK\}\}/); assert.doesNotMatch(off, /\{\{hands/); assert.match(off, /\{\{app NAME\}\}/); for (const p of [on, off]) assert.doesNotMatch(p, /\{\{(?:only|or|end)\b/);
});
