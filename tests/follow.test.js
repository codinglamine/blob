// The drawings on your screen: round the thing itself, and along with the page when you scroll (src/ui/follow.js).
const test = require('node:test'), assert = require('node:assert/strict'); const { snug, strip, Follow, WIDE } = require('../src/ui/follow');
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const W = 400, H = 900;
// A long page of made-up words, a bar above it and one below it that stay. at: how far it is scrolled. noise: as a JPEG leaves behind.
const page = (() => { const p = new Uint8Array(W * 4000).fill(250); for (let y = 20; y < 3980; y += 22 + Math.floor(rnd() * 3) * 9) for (let x = 14; x < W - 30;) { const w = 14 + Math.floor(rnd() * 60); for (let i = 0; i < w; i++) if (rnd() > 0.35) for (let j = 0; j < 9; j++) if (rnd() > 0.3) p[(y + j) * W + x + i] = 40; x += w + 7; } return p; })();
const bar = (() => { const p = new Uint8Array(W * 80).fill(225); for (let k = 0; k < 40; k++) { const x = Math.floor(rnd() * 380), y = 8 + Math.floor(rnd() * 60); for (let j = 0; j < 8; j++) for (let i = 0; i < 12; i++) p[(y + j) * W + x + i] = 70; } return p; })();
function shot(at, noise = 5, other = page) { const d = new Uint8Array(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = (y < 80 ? bar[y * W + x] : y >= H - 40 ? bar[(y - H + 40) * W + x] : other[(y - 80 + at) * W + x]) + (rnd() - 0.5) * noise; d.fill(Math.max(0, Math.min(255, v)), (y * W + x) * 4, (y * W + x) * 4 + 3); } return strip(d, W, H); }

test('it goes along with the page, there and back, and also far away', () => {
  const f = new Follow(shot(600), H, { y1: 400, y2: 420 }); let t = 0, n = 0;
  for (const at of [600, 600, 620, 700, 860, 1100, 1100, 1100, 1400, 1400, 1400, 1750, 1750, 1750, 1200, 700, 600]) { const t0 = performance.now(), r = f.look(shot(at)); t += performance.now() - t0; n++; assert.ok(r.sure, `at ${at}`); assert.ok(Math.abs(r.by - (600 - at)) <= 1, `${r.by} instead of ${600 - at}`); if (Math.abs(600 - at) > 60 && Math.abs(600 - at) < 500) { assert.ok(Math.abs(r.top - 80) < 26, 'top ' + r.top); assert.ok(Math.abs(r.foot - (H - 40)) < 26, 'foot ' + r.foot); } }
  console.log(`      ${(t / n).toFixed(1)} ms a picture`);
});
test('a thing on a bar that stays, stays', () => { const f = new Follow(shot(600), H, { y1: 10, y2: 60 }); for (const at of [650, 900]) assert.equal(f.look(shot(at)).by, 0); });
test('another page: not sure, and sure again when you come back', () => {
  const other = new Uint8Array(W * 4000).fill(250); for (let y = 30; y < 3900; y += 57) for (let x = 40; x < 300; x++) if (rnd() > 0.5) for (let j = 0; j < 20; j++) other[(y + j) * W + x] = 90;
  const f = new Follow(shot(600), H, { y1: 400, y2: 420 }); f.look(shot(640)); assert.equal(f.look(shot(500, 5, other)).sure, false); const r = f.look(shot(640)); assert.ok(r.sure && Math.abs(r.by + 40) <= 1);
});
test('an empty page gives nothing to hold on to', () => { const f = new Follow(new Uint8Array(WIDE * H).fill(255), H, { y1: 400, y2: 420 }); assert.ok(f.blind); assert.equal(f.look(new Uint8Array(WIDE * H).fill(255)).by, 0); });

test('the ring goes round the thing itself', () => {
  const img = { w: 300, h: 120, d: new Uint8Array(300 * 120).fill(250) }, fill = (x1, y1, x2, y2, v = 30) => { for (let y = y1; y < y2; y++) for (let x = x1; x < x2; x++) img.d[y * 300 + x] = v; };
  for (let x = 100; x < 150; x += 6) fill(x, 50, x + 4, 62); for (let x = 157; x < 200; x += 6) fill(x, 50, x + 4, 62); for (let x = 40; x < 92; x += 6) fill(x, 50, x + 4, 62); // three words
  assert.deepEqual(snug(img, [106, 47, 158 - 4, 65]), [100, 50, 152, 62], 'cut through on the left, too much on the other sides'); assert.deepEqual(snug(img, [96, 44, 204, 70]), [100, 50, 203, 62], 'two words stay two words');
  fill(20, 90, 280, 91); assert.deepEqual(snug(img, [100, 86, 150, 96]).slice(0, 1), [100], 'a line that goes on and on: that side stays'); assert.deepEqual(snug(img, [220, 20, 260, 40]), [220, 20, 260, 40], 'nothing there');
});
