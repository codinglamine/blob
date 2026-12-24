const test = require('node:test');
const assert = require('node:assert');
const { inside, landing, panel, menu, round, EDGE, GAP } = require('../src/places');
const area = { x: 0, y: 17, width: 1920, height: 1015 }, r = 30, size = { width: 372, height: 600 };

test('it stays on the screen wherever you put it', () => {
  for (const p of [{ x: -500, y: -500 }, { x: 9999, y: 9999 }, { x: 900, y: 500 }]) {
    const q = inside(p, r, area);
    assert.ok(q.x - r >= area.x + EDGE && q.x + r <= area.x + area.width - EDGE);
    assert.ok(q.y - r >= area.y + EDGE && q.y + r <= area.y + area.height - EDGE);
  }
});
test('let go near an edge it goes to the edge, in the middle it stays', () => {
  assert.equal(landing({ x: 1850, y: 500 }, r, area).x, 1920 - EDGE - r);
  assert.equal(landing({ x: 60, y: 500 }, r, area).x, EDGE + r);
  assert.deepEqual(landing({ x: 900, y: 500 }, r, area), { x: 900, y: 500 });
  assert.ok(landing({ x: 900, y: 500 }, r, area, 2000, 0).x > 1000); // thrown
});
test('the panel fits on the screen and never covers the blob, from every place', () => {
  for (const s of [size, { width: 460, height: 780 }]) for (const a of [area, { x: 1920, y: 0, width: 1280, height: 680 }]) for (let x = 42; x < a.width; x += 97) for (let y = 42; y < a.height; y += 61) {
    const p = inside({ x: a.x + x, y: a.y + y }, r, a), q = panel(p, r, s, a);
    assert.ok(q.x >= a.x + EDGE - 1 && q.x + q.width <= a.x + a.width - EDGE + 1, `x ${JSON.stringify([p, q])}`);
    assert.ok(q.y >= a.y + EDGE - 1 && q.y + q.max <= a.y + a.height - EDGE + 1, `y ${JSON.stringify([p, q])}`);
    const over = p.x + r > q.x && p.x - r < q.x + q.width && p.y + r > q.y && p.y - r < q.y + q.max;
    assert.ok(!over, `covers ${JSON.stringify([p, q])}`);
    assert.ok(q.max >= 280, `too low ${JSON.stringify([p, q])}`);
  }
});
test('the menu opens at the pointer and stays on the screen', () => {
  assert.deepEqual(menu({ x: 100, y: 100 }, { width: 200, height: 200 }, area), { x: 100, y: 100 });
  const m = menu({ x: 1900, y: 1020 }, { width: 200, height: 200 }, area);
  assert.ok(m.x + 200 <= 1920 && m.y + 200 <= area.y + area.height);
});
test('the round shape is a circle inside its window', () => {
  const s = round(100, 45);
  assert.ok(s.every((q) => q.x >= 0 && q.x + q.width <= 100 && q.y >= 0 && q.y + q.height <= 100));
  assert.ok(s[0].width < 40 && Math.max(...s.map((q) => q.width)) >= 88);
});
