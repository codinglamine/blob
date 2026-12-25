// Pointing at the screen (src/point.js) and handing something over to Claude's own app (src/make.js).
const test = require('node:test'), assert = require('node:assert/strict');
const Module = require('module'), load = Module._load; Module._load = (name, ...a) => (name === 'electron' ? {} : load(name, ...a)); // no Electron needed for this
const { inkOf, onSheet, spotOf, Still } = require('../src/point'), { makeIn, handOff, isOurs, KINDS } = require('../src/make'), { clean, signs } = require('../src/marks'), moves = require('../src/moves'), eye = require('../src/eye');

test('a ring, a line and an arrow, and nothing that isn’t one', () => {
  assert.deepEqual(inkOf('{{ring 1344 32.5 1440 54 | Share}}'), { how: 'ring', at: [1344, 32.5, 1440, 54], label: 'Share' });
  assert.deepEqual(inkOf('{{under 40, 22, 10, 20}}'), { how: 'under', at: [10, 20, 40, 22], label: '' }); assert.deepEqual(inkOf('{{arrow 90 90 10 10 | **here**}}').at, [90, 90, 10, 10]); assert.equal(inkOf('{{arrow 90 90 10 10 | **here**}}').label, 'here');
  for (const t of ['{{ring 70 3 74}}', '{{ring here}}', '{{ring 295 50 295 100}}', 'ring 1 2 3 4']) assert.equal(inkOf(t), null);
});
test('each stands where it belongs in the answer, and is never read out or shown', () => {
  const t = 'First click Share. {{ring 700 30 750 50 | Share}} Then drag it. {{arrow 100 100 400 600}} Done.', { text, list } = signs(t, true); assert.deepEqual(list.map((m) => m.ink.how), ['ring', 'arrow']);
  assert.ok(text.indexOf('\ue000') < text.indexOf('Then') && text.indexOf('\ue001') > text.indexOf('Then')); assert.equal(clean(t), 'First click Share. Then drag it. Done.');
  for (let i = 1; i <= t.length; i++) assert.doesNotMatch(clean(t.slice(0, i)), /[{}|]|70|ring/); assert.equal(signs('Look {{ring 700 30 7', false).list.length, 0);
});
test('on the sheet: room round it, never too small, never off the screen', () => {
  const size = { width: 2000, height: 1000 }, pic = { width: 1000, height: 500 }, r = onSheet(inkOf('{{ring 500 250 600 275}}'), size, pic); assert.deepEqual([r.x1, r.y1, r.x2, r.y2], [993, 494, 1207, 556]);
  const dot = onSheet(inkOf('{{ring 500 250 503 253}}'), size, pic); assert.ok(dot.x2 - dot.x1 >= 30 && dot.y2 - dot.y1 >= 26); const edge = onSheet(inkOf('{{ring 0 0 1000 500}}'), size, pic); assert.deepEqual([edge.x1, edge.y1, edge.x2, edge.y2], [3, 3, 1997, 997]);
  assert.deepEqual(spotOf(r), { x: 1207, y: 525 }); assert.deepEqual(spotOf(onSheet(inkOf('{{arrow 100 50 200 100}}'), size, pic)), { x: 400, y: 200 }); assert.equal(onSheet(inkOf('{{ring 900 20 1300 60}}'), size, pic), null, 'outside the picture');
});
test('Blob stands beside it, not on it, also in a corner', () => {
  const area = { x: 0, y: 0, width: 2000, height: 1000 }; for (const box of [{ x: 1880, y: 10, width: 110, height: 40 }, { x: 5, y: 940, width: 60, height: 50 }, { x: 900, y: 400, width: 200, height: 90 }, { x: 10, y: 20, width: 1980, height: 30 }]) {
    const p = moves.around(box, { x: 1000, y: 900 }, 30, area); assert.ok(p.x + 30 <= box.x || p.x - 30 >= box.x + box.width || p.y + 30 <= box.y || p.y - 30 >= box.y + box.height, JSON.stringify([box, p])); assert.ok(p.x >= 30 && p.x <= 1970 && p.y >= 30 && p.y <= 970); }
});
test('it goes when you click, scroll or type, and not when you only move the mouse', () => {
  const play = (events, long = 6000) => { let t = 0, x = 0, last = -5000; const s = new Still({ idle: () => Math.floor((t - last) / 1000), pointer: () => ({ x, y: 0 }), now: () => t }); for (t = 0; t <= long; t += 150) { for (const e of events) if (e.at > t - 150 && e.at <= t) { last = e.at; if (e.move) x++; } if (s.look()) return t; } return 0; };
  const moving = (from, to) => Array.from({ length: Math.ceil((to - from) / 20) }, (_, i) => ({ at: from + i * 20, move: true }));
  assert.equal(play([]), 0, 'nothing'); assert.equal(play(moving(500, 3000)), 0, 'moving'); assert.equal(play([...moving(500, 1000), ...moving(1900, 2600), ...moving(4000, 4100)]), 0, 'moving now and then');
  assert.ok(play([...moving(500, 2000), { at: 2600 }]), 'moved there, then a click'); assert.ok(play([{ at: 3000 }]), 'one click with a mouse that lies still'); assert.ok(play(Array.from({ length: 30 }, (_, i) => ({ at: 1000 + i * 100 }))) > 0, 'typing');
});
test('asking to point brings a picture along', () => { for (const t of ['Circle the export button', 'Can you highlight what I should click', 'point at the save icon', 'show me which one', 'Entoure le bouton', 'peux-tu souligner la phrase fausse']) assert.equal(eye.means(t), true, t); for (const t of ['What is a circle?', 'The circle theorem', 'Circle theorems, explain them', 'highlighters for school']) assert.equal(eye.means(t), false, t); });

test('something to make goes to Claude’s app, whole', () => {
  const t = 'I’ve written it out: press Enter in Claude. {{make slides | Six slides about cells, for my class.}}', m = makeIn(t); assert.deepEqual(m, { kind: 'slides', what: 'Six slides about cells, for my class.' }); assert.equal(clean(t).trim(), 'I’ve written it out: press Enter in Claude.');
  for (const k of Object.keys(KINDS)) assert.ok(makeIn(`{{make ${k} | A thing}}`), k); for (const no of ['{{make sandwich | with ham}}', '{{make constructor | xxxx}}', '{{make slides}}']) assert.equal(makeIn(no), null);
  const h = handOff(m, true); assert.ok(isOurs(h.open)); assert.equal(h.copy, ''); assert.equal(new URL(h.open).searchParams.get('q'), 'Use Claude Slides.\n\nSix slides about cells, for my class.');
  const odd = handOff({ kind: 'doc', what: 'Été & "co" #1 + 50% = ? http://x.y/?a=b' }, true); assert.ok(isOurs(odd.open)); assert.equal(new URL(odd.open).searchParams.get('q'), 'Use Claude Docs.\n\nÉté & "co" #1 + 50% = ? http://x.y/?a=b');
});
test('too long for a link, or no Claude app: then it is on the clipboard', () => {
  const long = handOff({ kind: '3d', what: 'a hook '.repeat(400) }, true); assert.equal(long.open, 'claude://claude.ai/new'); assert.ok(long.copy.startsWith('Use 3D Builds.')); assert.ok(isOurs(long.open));
  const none = handOff({ kind: 'page', what: 'A page' }, false); assert.equal(none.open, 'https://claude.ai/new'); assert.ok(none.copy); for (const bad of ['claude://code/new?q=x&folder=C:', 'claude://claude.ai/new?q=a&b=c', 'file:///c:/x', 'claude://claude.ai/new?q=a b', null]) assert.equal(isOurs(bad), false, String(bad));
});
