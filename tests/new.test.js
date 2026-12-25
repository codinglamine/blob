const test = require('node:test');
const assert = require('node:assert');
const { timersIn, Clock } = require('../src/clock');
const { Voice, plain } = require('../src/voice');
const { door, Line } = require('../src/door');
const net = require('net');

test('it reads a timer from an answer, and nothing silly', () => {
  assert.deepEqual(timersIn('Set.\n{{timer 1500 | Take a break}}'), [{ in: 1500, text: 'Take a break' }]);
  assert.deepEqual(timersIn('{{timer 0 | x}} {{timer 99999999 | x}} {{timer}}'), []);
  assert.deepEqual(timersIn('{{timer off}}'), [{ off: true }]);
});
test('a timer is kept, rings once, and one that was missed still comes', async () => {
  const kept = {}, rung = [], store = { read: (n) => kept[n], write: (n, v) => { kept[n] = JSON.parse(JSON.stringify(v)); } };
  const c = new Clock({ store, ring: (t, late) => rung.push([t.text, late]) });
  c.take([{ in: 0.05, text: 'soon' }, { in: 900, text: 'later' }]); assert.equal(kept['timers.json'].length, 2);
  await new Promise((done) => setTimeout(done, 160)); assert.deepEqual(rung, [['soon', false]]); assert.equal(c.list.length, 1);
  kept['timers.json'] = [{ id: 'x', at: Date.now() - 3600e3, text: 'while it was off' }]; const d = new Clock({ store, ring: (t, late) => rung.push([t.text, late]) });
  d.start(); await new Promise((done) => setTimeout(done, 60)); assert.deepEqual(rung[1], ['while it was off', true]); assert.equal(d.list.length, 0);
});
test('it reads along sentence by sentence, and leaves code and links out', () => {
  const v = new Voice({ settings: () => ({ who: 'michael' }), tell: () => {} }), told = []; v.say = (t) => { const p = plain(t); if (p) told.push(p); };
  const all = 'Seven times eight is 56. Think of 7 × 7, and add **seven**.\n```py\nprint(7 * 8). Not this. \n```\nEasy, right?\n\nSources:\n- [Maths](https://x.y)';
  for (let i = 1; i <= all.length; i += 3) v.follow(all.slice(0, i)); v.follow(all, true);
  assert.equal(told.join(' ').replace(/\s+/g, ' '), 'Seven times eight is 56. Think of 7 times 7, and add seven. Easy, right?');
  assert.ok(told.length >= 2);
});
test('signs are said as words', () => assert.equal(plain('x² = 9, so x = ±3 → done'), 'x squared equals 9, so x equals plus or minus 3, done'));
test('the other programs can only say what they may, and nobody waits for one that isn’t there', async () => {
  const name = 'blob-test-' + process.pid, got = [], d = door(name, { talk: () => got.push('talk'), open: () => got.push('open'), stop: (id) => got.push(['stop', id]), ask: (t, s) => got.push([t, s]) }), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const c = net.connect('\\\\.\\pipe\\' + name); c.write('{"do":"talk"}\n{"do":"ask","text":" What is 7 ','utf8'); await wait(30); c.write('times 8? ","spoken":true}\nnonsense\n{"do":"quit"}\n{"do":"ask"}\n[1]\n{"do":"open"}\n{"do":"crew-stop"}\n{"do":"crew-stop","id":"a1"}\n'); await wait(60);
  assert.deepEqual(got, ['talk', ['What is 7 times 8?', true], 'open', ['stop', 'a1']]); c.end(); d.close();
  const t0 = Date.now(); assert.equal(await new Line('nobody-' + process.pid).ask({ do: 'timers' }), null); assert.ok(Date.now() - t0 < 300);
  const heard = [], other = net.createServer((x) => { x.on('error', () => {}); x.on('data', (m) => { x.write('{"by":"itself","open":false}\n{"ok":true,"timers":[]}\n'); }); }).listen('\\\\.\\pipe\\' + name + 'b'); await wait(20);
  let gone = 0; const l = new Line(name + 'b', { on: (m) => heard.push(m.open), gone: () => gone++ }); assert.deepEqual(await l.ask({ do: 'timers' }), { ok: true, timers: [] }); assert.deepEqual(heard, [false]); l.close(); await wait(40); assert.equal(gone, 1); other.close();
});

const { halts, goesOn } = require('../src/turns'), { Ears } = require('../src/ears');
test('a "stop" with a scrap of its own voice stuck to it still counts', () => {
  for (const t of ['Stop.', 'Let stop.', 'Arrête !', 'to do. Stop']) assert.equal(halts(t, 'Tomorrow is open from three.'), true, t);
  for (const t of ['', 'Three.', 'the last bus stop is far away stop', 'I stopped']) assert.equal(halts(t, ''), false, t);
  assert.equal(halts('bus stop.', 'You wait at the bus stop.'), false); // its own words
  assert.equal(goesOn('Okay, yeah.'), false); assert.equal(goesOn('Can you also put maths'), true);
});
test('what the window knows about a sound comes back with its words', () => {
  const got = [], ears = new Ears({ settings: () => ({ hey: true }), tell: (w, d) => got.push([w, d]) }); ears.say = () => {};
  ears.maybe('x', 30, true, true, { sure: false, began: 12 }); ears.maybe('x', 40, true); ears.hear({ name: false, text: 'You look at my', id: 30 }); ears.hear({ name: false, text: 'Wait', id: 40 });
  assert.deepEqual(got, [['over', { text: 'You look at my', from: 12, sure: false }], ['over', { text: 'Wait', from: 40, sure: true }]]);
});
