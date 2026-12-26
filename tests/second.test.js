const test = require('node:test'), assert = require('node:assert');
const { Second, own, MINE } = require('../src/second');

// A pretend window with these things in it, a pretend Claude that takes these steps, and hands that write down what they were told.
const THINGS = [{ kind: 'edit', name: 'Title', has: 'Old' }, { kind: 'edit', name: 'PIN', secret: true }, { kind: 'button', name: 'Save' }, { kind: 'button', name: 'Send' }, { kind: 'button', name: 'Pay €12' }, { kind: 'button', name: '' }, { kind: 'listitem', name: 'Theo: can you share the notes and reply before Friday please' }, { kind: 'combobox', name: 'Class' }].map((t, i) => ({ n: i + 1, x: 200, y: 140 + i * 40, w: 100, h: 30, ...t }));
function pretend(steps, { yes = true, exe = 'notepad', asleep = 0, fails = {}, windows } = {}) {
  const did = [], asked = [], said = [], shown = []; let n = 0; const win = { id: 7, title: 'Letter', exe, x: 100, y: 100, w: 1000, h: 500 }, list = windows || [{ id: 1, title: 'Blob', exe: 'Blob' }, win, { id: 9, title: 'x', exe: 'WindowsTerminal' }];
  const hands = { ask: async (o) => {
    if (o.do === 'windows') return { windows: list }; if (o.do === 'own-look') return { shot: { data: 'x', width: 500, height: 250, x: 100, y: 100, w: 1000, h: 500 }, things: THINGS, win: list.find((w) => w.id === o.window), asleep: asleep-- > 0 }; if (o.do === 'own-seen') return { seen: true, x: 100 + o.x, y: 100 + o.y };
    did.push(o); return fails[o.do] ? { error: fails[o.do] } : { ok: true };
  } };
  const run = ({ each }) => new Promise((ok, no) => { const end = (v, e) => (e ? no(e) : ok(v)), more = (words) => { said.push(typeof words === 'string' ? words : words[1].text); const s = steps[n++]; setTimeout(() => each({ type: 'result', result: JSON.stringify(s || { do: 'done', say: 'Ready' }) }, end, more), 0); }; more('go'); });
  const d = new Second({ hands, run, tell() {}, confirm: async (what) => { asked.push(what); return yes; }, cursor: () => [Math.random() * 999, 5], window: async (name) => (name === 'Word' ? { id: 8, title: 'Essay', exe: 'WINWORD' } : null), point: { show: () => shown.push('show'), to: async (x, y) => shown.push([x, y]), press: () => shown.push('press'), hide: () => shown.push('hide') } });
  d.pause = () => new Promise((y) => setTimeout(y, 0)); return { d, did, asked, said, shown };
}

test('he works by number, while your own mouse goes where it likes', async () => {
  const { d, did, asked, said, shown } = pretend([{ do: 'write', n: 1, text: 'New' }, { do: 'press', n: 3, on: 'Save' }, { do: 'choose', n: 8, text: '11B' }, { do: 'click', x: 400, y: 10, on: 'the red dot' }, { do: 'scroll', x: 250, y: 125, by: 99 }, { do: 'key', keys: 'tab' }, { do: 'done', say: 'Saved.' }]);
  assert.deepEqual(await d.go('Rename it'), { say: 'Saved.', ok: true }); assert.deepEqual(did.map((o) => o.do), ['own-write', 'own-press', 'own-choose', 'own-tap', 'own-roll', 'own-key']); assert.ok(did.every((o) => o.window === 7)); assert.deepEqual(asked, []);
  assert.deepEqual([did[3].x, did[3].y, did[4].by], [800, 20, 10]); assert.deepEqual(shown[0], 'show'); assert.deepEqual(shown[1], [200, 140]); assert.equal(shown.at(-1), 'hide'); assert.match(said[1], /3 button “Save” 50,60/); assert.match(said[1], /2 edit “PIN” \(password/); assert.equal(d.on, false);
});
test('he drags with his own mouse', async () => {
  const p = pretend([{ do: 'drag', x: 250, y: 100, x2: 200, y2: 90, on: 'the brain' }]); await p.d.go('x'); const o = p.did[0]; assert.deepEqual([o.do, o.x, o.y, o.x2, o.y2, p.asked.length], ['own-drag', 500, 200, 400, 180, 0]);
});
test('what really stands on a button decides, not what Claude calls it', async () => {
  const a = pretend([{ do: 'press', n: 4, on: 'OK' }], { yes: false }), r = await a.d.go('x'); assert.deepEqual([r.ok, a.asked, a.did.length], [false, ['Press “Send”'], 0]);
  const b = pretend([{ do: 'press', n: 4, on: 'OK' }]); await b.d.go('x'); assert.deepEqual([b.asked.length, b.did.length], [1, 1]);
  const c = pretend([{ do: 'click', x: 50, y: 80, on: 'the round thing' }], { yes: false }); await c.d.go('x'); assert.deepEqual([c.asked, c.did.length], [['Press “Send”'], 0]); // by its place, it is still that button
  const e = pretend([{ do: 'choose', n: 8, text: 'Delete it' }], { yes: false }); await e.d.go('x'); assert.deepEqual([e.asked.length, e.did.length], [1, 0]);
  const f = pretend([{ do: 'press', n: 7 }]); await f.d.go('x'); assert.deepEqual([f.asked.length, f.did.length], [0, 1]); // a mail in a list is only opened, whatever it says
});
test('money, passwords, and programs he stays out of', async () => {
  for (const [step, more] of [[{ do: 'press', n: 5, on: 'Next' }], [{ do: 'click', x: 50, y: 100, on: 'Next' }], [{ do: 'write', n: 2, text: '1' }], [{ do: 'press', n: 3 }, { windows: [{ id: 7, title: 'x', exe: 'KeePassXC' }] }], [{ do: 'app', name: 'Windows PowerShell' }]]) {
    const p = pretend([step], more), r = await p.d.go('x').catch((e) => ({ ok: false, say: e.message })); assert.equal(r.ok, false, JSON.stringify(step)); assert.equal(p.did.length + p.asked.length, 0, JSON.stringify(step));
  }
});
test('a hidden page waits, a step that fails is told, and a real mouse is asked for', async () => {
  const a = pretend([{ do: 'press', n: 3 }], { asleep: 3 }); assert.equal((await a.d.go('x')).ok, true); assert.equal(a.did.length, 1);
  const b = pretend([{ do: 'press', n: 3 }, { do: 'press', n: 99 }, { do: 'press', n: 6 }, { do: 'key', keys: 'ctrl+s' }, { do: 'app', name: 'Word' }], { fails: { 'own-press': 'changed' } }); await b.d.go('x'); assert.match(b.said[1], /says something else now/); assert.match(b.said[2], /no number 99/); assert.match(b.said[3], /no name/); assert.match(b.said[4], /Only single keys/); assert.equal(b.d.win.id, 8);
  const c = pretend([{ do: 'borrow', say: 'This drawing needs a real mouse.' }]); assert.deepEqual(await c.d.go('x'), { say: 'This drawing needs a real mouse.', ok: false, borrow: true, window: 7 });
});
test('you stop him, and he only takes your mouse when you say so', async () => {
  const p = pretend([{ do: 'press', n: 3 }, { do: 'press', n: 3 }]), act = p.d.act.bind(p.d); p.d.act = async (s) => { const r = await act(s); p.d.stop(); return r; }; await assert.rejects(p.d.go('x'), (e) => e.stopped === true); assert.equal(p.did.length, 1); assert.equal(p.shown.at(-1), 'hide');
  assert.equal(own('{"do":"type","text":"x"}'), null); assert.equal(own('{"do":"press"}'), null); assert.ok(MINE.test('use my mouse to draw a circle') && MINE.test('utilise ma souris') && !MINE.test('rename the chapter'));
});
