const test = require('node:test');
const assert = require('node:assert');
const { flop, amble, stroll, beside } = require('../src/moves');
const { inside, EDGE } = require('../src/places');
const { where } = require('../src/where');
const { clean, goOf, signs, boardOf } = require('../src/marks');
const { sum, ticks } = require('../src/ui/sums');
const { board, besideBoard, words, shared, GAP } = require('../src/places');
const { Voice, plain } = require('../src/voice');
const area = { x: 0, y: 0, width: 1920, height: 1020 }, r = 38, L = EDGE + r, R = 1920 - L, T = L, B = 1020 - L, home = { x: R, y: B };
const some = [[R, B], [L, T], [R, T], [L, B], [960, 510], [1000, 520], [960, 60], [300, 900], [R, 500]].map(([x, y]) => ({ x, y }));

test('down the stairs it always gets there, right side up, and on time', () => {
  for (const a of some) for (const b of some) if (a !== b) {
    const t = flop(a, b, r, area), end = t.at(t.long + 1), way = `${JSON.stringify(a)} to ${JSON.stringify(b)}`;
    assert.ok(Math.hypot(end.x - b.x, end.y - b.y) < 0.01, way); assert.ok(Math.abs(end.turn % 360) < 0.01 || Math.abs(Math.abs(end.turn % 360) - 360) < 0.01, `${way} ${end.turn}`);
    assert.ok(t.long > 150 && t.long < 5200, `${way} takes ${t.long}`);
    for (let ms = 0; ms < t.long; ms += 12) { const p = t.at(ms), q = t.at(ms + 12); assert.ok([p.x, p.y, p.vx, p.vy, p.turn].every(Number.isFinite), way); assert.ok(Math.hypot(q.x - p.x, q.y - p.y) < 45, `${way} jumps at ${ms}`); assert.ok(p.y < B + 40 && p.x > -40 && p.x < 1960, way); }
    for (const s of t.treads) assert.ok(s.at > 0 && s.at < t.long && s.w > 40, way);
  }
  assert.ok(flop({ x: L, y: T }, { x: R, y: B }, r, area).treads.length >= 5);
});
test('by itself it goes every way, not only sideways, and stays near its place', () => {
  const ways = new Set(); let p = { x: R, y: B };
  for (let i = 0; i < 300; i++) {
    const to = stroll(p, { x: R, y: B }, r, area, 190, false); assert.deepEqual(to, inside(to, r, area)); assert.ok(Math.hypot(to.x - R, to.y - B) <= 191);
    if (Math.hypot(to.x - p.x, to.y - p.y) > 3) { ways.add(Math.round(Math.atan2(to.y - p.y, to.x - p.x) / (Math.PI / 4))); const t = amble(p, to), e = t.at(t.long + 5); assert.ok(Math.hypot(e.x - to.x, e.y - to.y) < 0.01); assert.ok(t.long < 5000, String(t.long)); } p = to;
  }
  assert.ok(ways.size >= 5, [...ways].join());
  for (let i = 0; i < 200; i++) { const to = stroll(p, home, r, area, 420, true); assert.ok([L, R].includes(to.x) || [T, B].includes(to.y)); }
});
test('beside something it does not cover it, and it stays on the screen', () => {
  for (const p of [{ x: 5, y: 5 }, { x: 1915, y: 1015 }, { x: 900, y: 400 }, { x: 1900, y: 20 }]) { const to = beside(p, home, r, area); assert.deepEqual(to, inside(to, r, area)); assert.ok(Math.hypot(to.x - p.x, to.y - p.y) > r + 5, JSON.stringify([p, to])); }
});
test('it knows a place when it hears one, and leaves questions alone', () => {
  const about = { at: { x: 900, y: 500 }, before: { x: 200, y: 200 }, pointer: { x: 400, y: 300 }, home, r, area, others: [] }, go = (t) => { const w = where(t, about); return w && (w.to ? [w.to.x, w.to.y].join() : w.thing ? 'thing' : 'sorry'); };
  const same = { 'Go to the top left.': [L, T], 'hey blob, can you move to the bottom right corner please?': [R, B], 'Go to the left side of the screen': [L, 500], 'move up a little': [900, 350], 'Go home': [R, B], 'go to the middle': [960, 510], 'Get out of the way': [R, B], 'Go back.': [200, 200], 'Go to the other side.': [1020, 500], 'top left': null, 'Jump down': [900, B], 'go right': [R, 500] };
  for (const [t, p] of Object.entries(same)) assert.equal(go(t), p && p.join(), t);
  const come = where('Come here', about); assert.ok(come.here && Math.hypot(come.to.x - 400, come.to.y - 300) < 100);
  assert.equal(go('Go to the search bar'), 'thing'); assert.equal(go('go to the other screen'), 'sorry');
  for (const t of ['Go over this exercise with me', 'go to the next question', 'Come up with three ideas', 'go on', 'go right now', 'Move x to the left side of the equation', 'stay', 'What is at the top left of the periodic table?', 'get me the answer', 'run me through it']) assert.equal(go(t), null, t);
});
test('the marks for a place and for a new chat are never shown', () => {
  assert.equal(clean('It is up there.\n{{go 71.5 4.2}}'), 'It is up there.\n'); assert.deepEqual(goOf('x {{go 71.5 4.2}}'), [71.5, 4.2]); assert.deepEqual(goOf('{{go 1171 40}}'), [1171, 40]); assert.equal(goOf('{{go there}}'), null);
  for (const t of ['{', '{{', '{{ne', '{{new', '{{new}}', '{{go 7', '{{new}}\n']) assert.equal(clean(t).trim(), '', t); assert.equal(clean('{{new}}\nParis.'), 'Paris.');
  assert.equal(clean('a set {1, 2'), 'a set {1, 2');
});
test('a formula is worked out, and nothing else is', () => {
  const v = (t, x = 2) => sum(t)({ x, t: x, y: 3, C: 5 }), near = (t, n, x) => assert.ok(Math.abs(v(t, x) - n) < 1e-9, `${t} gives ${v(t, x)}, not ${n}`);
  near('2x^2 - 3x + 1', 3); near('-x^2', -4); near('e^(2x)', Math.exp(4)); near('C*e^(2x)', 5 * Math.exp(4)); near('sin(pi/2)', 1); near('sin x', Math.sin(2)); near('sin^2(x)', Math.sin(2) ** 2); near('2sin(x)cos(x)', Math.sin(4)); near('sqrt(x+2)/2', 1); near('ln(e)', 1); near('1/2x', 1); near('2(x+1)(x-1)', 6); near('x^(1/3)', -2, -8); near('y = 2x²', 8); near('max(x, 7)', 7); near('2^-x', 0.25); near('1.5e3', 1500); near('abs(x-5)', 3); near('2e^x', 2 * Math.exp(2)); near('x y', 6);
  for (const t of ['process.exit()', 'x; y', 'x[0]', '(x', '', '2 +', 'x = 3', '"a"']) assert.throws(() => sum(t), undefined, t);
  assert.deepEqual(ticks(-2, 2, 5), [-2, -1, 0, 1, 2]); assert.deepEqual(ticks(0, 0.35, 5), [0, 0.1, 0.2, 0.3]);
});
test('what goes on the board comes out of the text, and its voice gets there at the right word', () => {
  const all = 'Look at this.\n```board\ntitle Growth\ngraph -1 2\n```\nIt grows at twice its size. {{go 40 25}}This line here says so.\n```board\nmath y = 2\n```\n';
  assert.equal(clean(all).replace(/\s+/g, ' ').trim(), 'Look at this. It grows at twice its size. This line here says so.'); assert.equal(boardOf(all), 'title Growth\ngraph -1 2\nmath y = 2');
  for (let i = 1; i < all.length; i++) assert.ok(!/board|title|```|\{\{|graph|math|`$/.test(clean(all.slice(0, i))), JSON.stringify(clean(all.slice(0, i))));
  assert.equal(clean('Run this:\n```py\nprint(1)\n```\nDone'), 'Run this:\n```py\nprint(1)\n```\nDone');
  const got = [], v = new Voice({ settings: () => ({ who: 'michael' }), tell: (w, d) => { if (w === 'sign') got.push(['mark', d.n]); } }); v.say = (t) => { const p = plain(t); if (/\w/.test(p)) got.push(p); };
  for (let i = 1; i <= all.length; i += 4) v.follow(signs(all.slice(0, i)).text); v.follow(signs(all, true).text, true);
  assert.deepEqual(got.map((g) => (Array.isArray(g) ? g[1] : g.replace(/\s+/g, ' '))), ['Look at this.', 0, 1, 'It grows at twice its size.', 2, 'This line here says so.', 3]);
});
test('the board stands beside the blob, not over it or over the line it explains, and whole on the screen', () => {
  for (const a of [area, { x: 0, y: 0, width: 1280, height: 680 }]) for (const x of [50, 400, 700, 1000, 1230]) for (const y of [50, 300, 620]) for (const tall of [90, 360, 640]) {
    const p = { x, y }, line = { x: Math.max(0, x - 320), y: y - 50, width: 280, height: 90, much: 8 }, me = { x: x - r, y: y - r, width: 2 * r, height: 2 * r }, box = (b) => ({ x: b.x, y: b.y, width: b.width, height: Math.min(tall, b.max) }), all = JSON.stringify([p, tall, a.width]);
    const b = box(board(p, r, tall, [], a)); assert.equal(shared(b, me), 0, all); assert.ok(Math.max(b.x - me.x - 2 * r, me.x - b.x - b.width, b.y - me.y - 2 * r, me.y - b.y - b.height) <= GAP + 1, all); assert.ok(b.x >= a.x && b.y >= a.y && b.x + b.width <= a.x + a.width && b.y + b.height <= a.y + a.height, all);
    const c = box(board(p, r, tall, [line], a)); assert.equal(shared(c, me), 0, all); assert.ok(shared(c, line) < 9000, all + shared(c, line));
    const to = besideBoard(b, p, r, a); assert.ok(shared(b, { x: to.x - r, y: to.y - r, width: 2 * r, height: 2 * r }) < 1, all);
    const w = words(p, r, { width: 350, height: 340 }, a); assert.ok(w.x >= a.x && w.y >= a.y && w.x + w.width <= a.x + a.width && w.y + w.height <= a.y + a.height && w.height > 200, all);
  }
  const first = board({ x: 700, y: 300 }, r, 300, [], area), again = board({ x: 600, y: 300 }, r, 300, [], area, first.side); assert.equal(first.side, again.side); // a small move doesn't make it change sides
});
