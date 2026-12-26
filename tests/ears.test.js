// He hears you every time: does the program that listens fall over or hang, then it is up again, and nothing you said is lost.
const test = require('node:test'), assert = require('node:assert'), { EventEmitter } = require('events'), { Ears, NEEDS } = require('../src/ears');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function made({ hey = true, slack = [60, 60], pauses = [5, 40, 40] } = {}) {
  const procs = [], got = [], out = () => Object.assign(new EventEmitter(), { setEncoding() {} });
  const start = () => { const p = Object.assign(new EventEmitter(), { wrote: [], stdout: out(), stderr: out(), kill() { p.dead = true; p.emit('close'); }, stdin: Object.assign(new EventEmitter(), { write: (l) => p.wrote.push(JSON.parse(l)), end() {} }) }); procs.push(p); return p; };
  const ears = new Ears({ settings: () => ({ hey }), tell: (...a) => got.push(a), start, slack, pauses });
  return { ears, procs, got, says: (p, o) => p.stdout.emit('data', JSON.stringify(o) + '\n'), did: (p) => p.wrote.map((o) => o.do + (o.data || '')).join(' ') };
}

test('it falls over while he waits for his name: up again by itself, each time a little later', async () => {
  const { ears, procs, did } = made(); ears.listen(); assert.equal(did(procs[0]), 'load');
  procs[0].emit('close'); await wait(20); assert.equal(procs.length, 2); assert.equal(did(procs[1]), 'load');
  procs[1].emit('close'); await wait(20); assert.equal(procs.length, 2); await wait(40); assert.equal(procs.length, 3); ears.end();
  await wait(60); assert.equal(procs.length, 3); // sent away on purpose: it stays away
});

test('it falls over while you talk: the new one hears everything you had said, and you notice nothing', async () => {
  const { ears, procs, got, says, did } = made(); ears.listen(); ears.begin(); ears.sound('a'); ears.sound('b'); procs[0].emit('close');
  assert.equal(did(procs[1]), 'begin sounda soundb load'); ears.sound('c'); ears.finish(); assert.equal(did(procs[1]), 'begin sounda soundb load soundc end');
  says(procs[1], { text: 'What is a cell' }); assert.deepEqual(got, [['text', 'What is a cell', '']]); ears.end();
});

test('it hangs on your last word: started again, and the answer still comes', async () => {
  const { ears, procs, got, says, did } = made(); ears.listen(); ears.begin(); ears.sound('a'); ears.finish(); says(procs[0], { partial: 'Wh' }); await wait(90);
  assert.ok(procs[0].dead); assert.equal(did(procs[1]), 'begin sounda end load'); says(procs[1], { text: 'What' }); await wait(80); assert.equal(procs.length, 2); assert.deepEqual(got.at(-1), ['text', 'What', '']); ears.end();
});

test('it hangs on his name: started again. An answer in time, or no more need for one: left alone', async () => {
  const { ears, procs, got, says } = made(); ears.listen(); ears.maybe('x', 1); await wait(30); says(procs[0], { name: true, id: 1 }); assert.deepEqual(got, [['called', { from: 1 }]]); await wait(80); assert.equal(procs.length, 1);
  ears.begin(); ears.finish(); ears.cancel(); await wait(80); assert.equal(procs.length, 1);
  ears.maybe('x', 2); await wait(90); assert.ok(procs[0].dead); await wait(20); assert.equal(procs.length, 2); ears.end();
});

test('there is no program at all: he says what he needs, once, and doesn’t try again for every sound', async () => {
  const { ears, procs, got } = made({ hey: false }); ears.begin(); procs[0].emit('error', new Error('ENOENT')); procs[1].emit('error', new Error('ENOENT')); assert.deepEqual(got, [['error', NEEDS]]); await wait(60); assert.equal(procs.length, 2);
  const b = made({ pauses: [5, 5, 500] }); b.ears.listen(); for (let i = 0; i < 3; i++) { b.procs[i].emit('error', new Error('ENOENT')); await wait(15); } const n = b.procs.length; for (let i = 0; i < 9; i++) b.ears.maybe('x', i); assert.equal(b.procs.length, n); b.ears.end();
});

test('the scripts of every window go together: no name is used twice, or that window would stay empty', () => {
  const fs = require('fs'), path = require('path'), vm = require('vm'), ui = path.join(__dirname, '..', 'src', 'ui');
  for (const page of fs.readdirSync(ui).filter((f) => f.endsWith('.html'))) {
    const parts = [...fs.readFileSync(path.join(ui, page), 'utf8').matchAll(/<script src="([\w.-]+)"><\/script>/g)].map((m) => path.join(ui, m[1])).filter((f) => fs.existsSync(f));
    assert.doesNotThrow(() => new vm.Script(parts.map((f) => fs.readFileSync(f, 'utf8')).join('\n;\n')), page);
  }
});
