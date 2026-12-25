// How it gets from one place to another. Only sums, no windows, so tests/moves.test.js can check every corner.
// A trip is { long, at(ms), hits, treads }: how many ms it takes, where it is after so many (x, y, how fast in dots a second,
// how far it is turned), when it lands on something and how hard, and the steps of the stairs under it.
const { EDGE, inside } = require('./places');
const FALL = 4200; // how hard it falls, in dots a second, every second

const between = (low, v, high) => Math.max(low, Math.min(high, v));

// Thrown from one point to the next: up a little first, then down by its own weight.
function leg(from, to, { up = 14, turn = 0, wait = 0, fall = FALL } = {}) {
  up = Math.max(up, from.y - to.y + 6); // it must get above where it lands
  const v = Math.sqrt(2 * fall * up), down = Math.sqrt(2 * fall * (up + to.y - from.y));
  return { from, to, turn, wait, fall, v, ms: ((v + down) / fall) * 1000, hit: between(0.25, down / 1000, 1) };
}

function trip(legs, treads = []) {
  let t = 0, turned = 0;
  for (const l of legs) { l.start = t; l.turned = turned; t += l.ms + l.wait; turned += l.turn; }
  const end = legs[legs.length - 1];
  return {
    long: end.start + end.ms, treads, turns: turned,
    hits: legs.map((l) => ({ at: l.start + l.ms, how: l.hit, turn: l.turned + l.turn })),
    at(ms) {
      const l = legs.findLast((x) => ms >= x.start) || legs[0], s = between(0, ms - l.start, l.ms) / 1000, k = (s * 1000) / l.ms, flying = k < 1;
      const vx = ((l.to.x - l.from.x) / l.ms) * 1000;
      return k === 1 ? { ...l.to, vx: 0, vy: 0, turn: l.turned + l.turn } : { x: l.from.x + (l.to.x - l.from.x) * k, y: l.from.y - l.v * s + (l.fall * s * s) / 2, vx, vy: flying ? l.fall * s - l.v : 0, turn: l.turned + l.turn * k };
    },
  };
}

// Down a flight of stairs, flopping head over heels. Straight down there is no room for stairs, so there it zigzags.
function stairs(from, to, r) {
  const dx = to.x - from.x, dy = to.y - from.y, n = between(3, Math.round(Math.max(dy / 66, Math.abs(dx) / 130)), 9), way = Math.sign(dx) || 1;
  const sway = Math.abs(dx) / n < 24 ? 30 : 0, turn = (way * 360 * Math.max(1, Math.round(n / 3))) / n, legs = [], treads = [];
  let p = from;
  for (let i = 1; i <= n; i++) {
    const q = i === n ? to : { x: from.x + (dx * i) / n + (i % 2 ? sway : -sway), y: from.y + (dy * i) / n };
    legs.push(leg(p, q, { up: i === 1 ? 26 : 15, turn, wait: i === n ? 0 : between(16, 62 - i * 8, 62) })); // it goes faster and faster
    if (i < n) treads.push({ x: q.x, y: q.y + r + 3, w: Math.round(between(r * 1.7, Math.abs(dx) / n + r, r * 4)), leg: legs.length - 1 });
    p = q;
  }
  return { legs, treads };
}

// Where you asked it to go: down the stairs. Is that higher up, then it jumps to the top of the stairs first; is there no room
// above it for stairs, then it climbs.
function flop(from, to, r, area) {
  const dx = to.x - from.x, dy = to.y - from.y, top = area.y + EDGE + r;
  let legs = [], start = from;
  if (dy < 110) {
    const lift = Math.min(to.y - top, between(180, Math.abs(dx) * 0.45, 340));
    if (lift < 100) {
      const n = between(2, Math.round(Math.hypot(dx, dy) / 150), 7); let p = from;
      for (let i = 1; i <= n; i++) { const q = i === n ? to : { x: from.x + (dx * i) / n, y: Math.max(top, from.y + (dy * i) / n) }; legs.push(leg(p, q, { up: Math.max(30, p.y - q.y + 22), wait: i === n ? 0 : 60 })); p = q; }
      return trip(legs);
    }
    const side = Math.abs(dx) > 220 ? from.x + dx * 0.25 : to.x + (to.x > area.x + area.width / 2 ? -1 : 1) * 190;
    start = inside({ x: side, y: to.y - lift }, r, area);
    legs = [leg(from, start, { up: Math.max(40, from.y - start.y + 26), wait: 150 })];
  }
  const s = stairs(start, to, r), first = legs.length; legs.push(...s.legs);
  const treads = s.treads.map((t) => ({ ...t, leg: t.leg + first })); if (first) treads.unshift({ x: start.x, y: start.y + r + 3, w: Math.round(r * 2.6), leg: 0 });
  const all = trip(legs, treads);
  for (const t of all.treads) t.at = all.hits[t.leg].at;
  return all;
}

// By itself, just to be somewhere else: along the ground it hops, up it springs, and any other way it drifts there in a bend.
function amble(from, to, chance = Math.random) {
  const dx = to.x - from.x, dy = to.y - from.y, far = Math.hypot(dx, dy);
  if (Math.abs(dx) > Math.abs(dy) * 1.6 || dy < -40) {
    const n = Math.max(1, Math.round(far / (dy < -40 ? 84 : 62))), legs = []; let p = from;
    for (let i = 1; i <= n; i++) { const q = i === n ? to : { x: from.x + (dx * i) / n, y: from.y + (dy * i) / n }; legs.push(leg(p, q, { up: Math.max(12, p.y - q.y + 12), wait: i === n ? 0 : 70, fall: 900 })); p = q; }
    return trip(legs);
  }
  const long = Math.max(900, far * 7.5), bend = (chance() < 0.5 ? -1 : 1) * far * 0.2, nx = -dy / far, ny = dx / far;
  const place = (ms) => { const e = (1 - Math.cos(between(0, ms / long, 1) * Math.PI)) / 2, b = Math.sin(e * Math.PI) * bend; return { x: from.x + dx * e + nx * b, y: from.y + dy * e + ny * b }; };
  return { long, treads: [], turns: 0, hits: [{ at: long, how: 0.3, turn: 0 }], at: (ms) => { const a = place(ms), b = place(ms + 8); return ms >= long ? { ...to, vx: 0, vy: 0, turn: 0 } : { ...a, vx: (b.x - a.x) * 125, vy: (b.y - a.y) * 125, turn: 0 }; } };
}

// Where it strolls to by itself: any way it likes, near home (where you put it). After a trip it mostly goes back there, so it
// is never in your way for long. far: it may go anywhere, but it sits down at an edge of the screen.
function stroll(p, home, r, area, reach, far, chance = Math.random) {
  if (far) {
    const a = inside({ x: area.x + chance() * area.width, y: area.y + chance() * area.height }, r, area), side = Math.floor(chance() * 4);
    return inside([{ x: -1e9, y: a.y }, { x: 1e9, y: a.y }, { x: a.x, y: 1e9 }, { x: a.x, y: -1e9 }][side], r, area);
  }
  if (Math.hypot(p.x - home.x, p.y - home.y) > 4 && chance() < 0.65) return { ...home };
  let best = null;
  for (let i = 0; i < 8; i++) { // near an edge half of all ways lead out of the screen: it takes the longest of a few
    const way = chance() * Math.PI * 2, long = reach * (0.45 + chance() * 0.55), to = inside({ x: home.x + Math.cos(way) * long, y: home.y + Math.sin(way) * long }, r, area), d = Math.hypot(to.x - p.x, to.y - p.y);
    if (d > 60 && (!best || (i < 3 && d > best.d))) best = { to, d };
  }
  return best ? best.to : { ...home };
}

// Next to something on the screen, without covering it: on the side it comes from, if there is room.
function beside(point, from, r, area, not = null) { // not: a box it shouldn't stand on
  const d = r + 20, all = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.75, 0.75], [-0.75, 0.75]].map(([x, y]) => ({ x: point.x + x * d, y: point.y + y * d }));
  const fits = all.filter((p) => { const q = inside(p, r, area); return Math.hypot(q.x - p.x, q.y - p.y) < 3 && !(not && p.x + r > not.x && p.x - r < not.x + not.width && p.y + r > not.y && p.y - r < not.y + not.height); });
  const cost = (p) => Math.hypot(p.x - from.x, p.y - from.y) * 0.2 + (p.x > point.x + 1 && p.y === point.y ? 0 : p.y > point.y + 1 ? 60 : 90); // after a line of text there is mostly room
  return inside((fits.length ? fits : all).sort((a, b) => cost(a) - cost(b))[0], r, area);
}

// The same for a thing with a size, such as what it has just put a ring round.
function around(box, from, r, area) {
  const d = r + 14, mx = box.x + box.width / 2, my = box.y + box.height / 2, all = [{ x: box.x + box.width + d, y: my, c: 0 }, { x: box.x - d, y: my, c: 60 }, { x: mx, y: box.y + box.height + d + 6, c: 90 }, { x: mx, y: box.y - d - 34, c: 140 }]; // a label stands above it
  const fits = all.filter((p) => { const q = inside(p, r, area); return Math.hypot(q.x - p.x, q.y - p.y) < 3; }), { x, y } = (fits.length ? fits : all).sort((a, b) => a.c - b.c + (Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y)) * 0.05)[0];
  return inside({ x, y }, r, area);
}

module.exports = { flop, amble, stroll, beside, around };
