// Where things go on the screen. Only sums in here: no windows, so tests/places.test.js can check every corner.
// A place is the middle of the blob; area is the part of the screen that is free (without the taskbar).
const EDGE = 12; // nothing comes closer to the edge of the screen
const GAP = 12; // between the blob and its panel
const NEAR = 44; // let go this close to an edge, the blob goes to that edge

const between = (low, v, high) => Math.max(low, Math.min(Math.max(low, high), v));

function inside(p, r, area) {
  return {
    x: Math.round(between(area.x + EDGE + r, p.x, area.x + area.width - EDGE - r)),
    y: Math.round(between(area.y + EDGE + r, p.y, area.y + area.height - EDGE - r)),
  };
}

// Thrown: it goes on a little the way it was moving, and sticks to an edge that is near.
function landing(p, r, area, vx = 0, vy = 0) {
  const to = inside({ x: p.x + vx * 0.13, y: p.y + vy * 0.13 }, r, area);
  const left = area.x + EDGE + r, right = area.x + area.width - EDGE - r;
  if (to.x - left < NEAR) to.x = left; else if (right - to.x < NEAR) to.x = right;
  return inside(to, r, area);
}

// The panel: above the blob or below it, wherever there is more room, with its middle at the blob's; near an edge it slides back
// onto the screen. In the middle of a low screen there is no room either way: then it stands beside it. `max` is how tall it may get.
function panel(p, r, size, area) {
  const right = p.x > area.x + area.width / 2;
  const up = p.y - r - GAP - area.y - EDGE, down = area.y + area.height - EDGE - p.y - r - GAP;
  if (Math.max(up, down) < Math.min(400, size.height)) {
    const max = Math.min(size.height, area.height - EDGE * 2);
    const x = right ? p.x - r - GAP - size.width : p.x + r + GAP;
    return { x: Math.round(x), y: Math.round(between(area.y + EDGE, p.y + r + 24 - max, area.y + area.height - EDGE - max)), width: size.width, max, grow: 'up' };
  }
  const grow = up >= down ? 'up' : 'down', max = Math.round(Math.min(size.height, Math.max(up, down)));
  const x = between(area.x + EDGE, p.x - size.width / 2, area.x + area.width - EDGE - size.width);
  return { x: Math.round(x), y: Math.round(grow === 'up' ? p.y - r - GAP - max : p.y + r + GAP), width: size.width, max, grow };
}

// How much two boxes lie over each other, in dots.
const shared = (a, b) => Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
// The whiteboard stands right beside the blob, with its title at the blob's height, and never over it, over the panel, or over
// the line it is explaining. tall: how high it is now. was: the side it stands on; it only changes sides when it has to.
const DOWN = 16; // from the top of the board to the top of the blob
function board(p, r, tall, avoid, area, was) {
  const width = Math.min(500, area.width - EDGE * 2), max = Math.min(820, area.height - EDGE * 2), height = Math.min(tall, max), me = { x: p.x - r - 6, y: p.y - r - 6, width: r * 2 + 12, height: r * 2 + 12 };
  const X = (x) => Math.round(between(area.x + EDGE, x, area.x + area.width - EDGE - width)), Y = (y) => Math.round(between(area.y + EDGE, y, area.y + area.height - EDGE - height));
  const beside = [p.y - r - DOWN, ...avoid.flatMap((b) => [b.y - GAP - height, b.y + b.height + GAP])], roomy = p.x > area.x + area.width / 2 ? 'left' : 'right'; let best = null;
  const seat = (side, x_, y_) => {
    const x = X(x_), y = Y(y_), box = { x, y, width, height }, gap = Math.hypot(between(x, p.x, x + width) - p.x, between(y, p.y, y + height) - p.y) - r;
    const cost = shared(me, box) * 40 + avoid.reduce((s, b) => s + shared(b, box) * (b.much || 3), 0) + Math.max(0, gap - GAP) * 14 + Math.abs(y - Y(p.y - r - DOWN)) * 0.5 + (was && side !== was ? 1500 : 0) + (side === roomy ? 0 : 300) + (side === 'over' || side === 'under' ? 900 : 0);
    if (!best || cost < best.cost) best = { cost, side, x, y, width, max };
  };
  for (const y of beside) { seat('left', p.x - r - GAP - width, y); seat('right', p.x + r + GAP, y); }
  for (const b of avoid) { seat('left', b.x - GAP - width, p.y - r - DOWN); seat('right', b.x + b.width + GAP, p.y - r - DOWN); }
  for (const x of [p.x - width / 2, p.x - r, p.x + r - width]) { seat('over', x, p.y - r - GAP - height); seat('under', x, p.y + r + GAP); }
  delete best.cost; return best;
}
// And the other way round: you moved the board, so where does the blob stand now?
function besideBoard(card, p, r, area) {
  const y = card.y + r + DOWN, all = [{ x: card.x - GAP - r, y }, { x: card.x + card.width + GAP + r, y }, { x: card.x + card.width / 2, y: card.y - GAP - r }, { x: card.x + card.width / 2, y: card.y + card.height + GAP + r }].map((q) => ({ ...q, to: inside(q, r, area) }));
  const fits = all.filter((q) => Math.abs(q.to.x - q.x) < 2 && (q.y !== y || shared(card, { x: q.to.x - r, y: q.to.y - r, width: 2 * r, height: 2 * r }) === 0));
  return (fits.length ? fits : all).map((q, i) => ({ to: q.to, cost: Math.hypot(q.to.x - p.x, q.to.y - p.y) + (q.y === y ? 0 : 400) + i })).sort((a, b) => a.cost - b.cost)[0].to;
}
// The bubbles with words: above the blob or under it, and always whole on the screen. off: the place it is explaining; they go
// to the other side of that.
function words(p, r, size, area, off) {
  const over = p.y - r - area.y, under = area.y + area.height - p.y - r, down = off ? off.y < p.y + r && under > 190 : over < Math.min(230, under);
  const right = off ? (off.x > p.x + 4 ? p.x - r - size.width > area.x - 60 : p.x + r + 300 > area.x + area.width) : p.x > area.x + area.width / 2, height = Math.round(Math.min(size.height, down ? under : over));
  return { x: Math.round(between(area.x, right ? p.x + r + 12 - size.width : p.x - r - 12, area.x + area.width - size.width)), y: Math.round(down ? p.y + r : p.y - r - height), width: size.width, height, right, down };
}

// A little menu at the pointer, kept on the screen.
function menu(at, size, area) {
  return {
    x: Math.round(at.x + size.width + EDGE > area.x + area.width ? Math.max(area.x + EDGE, at.x - size.width) : at.x),
    y: Math.round(at.y + size.height + EDGE > area.y + area.height ? Math.max(area.y + EDGE, at.y - size.height) : at.y),
  };
}

// Windows wants a round window told in rectangles: a stack of thin ones, as wide as the circle is there.
function round(width, r) {
  const c = width / 2, step = 2, out = [];
  for (let y = Math.floor(c - r); y < c + r; y += step) {
    const half = Math.sqrt(Math.max(0, r * r - (y + step / 2 - c) ** 2));
    if (half >= 1) out.push({ x: Math.round(c - half), y, width: Math.round(half * 2), height: step });
  }
  return out;
}

module.exports = { EDGE, GAP, inside, landing, panel, board, besideBoard, words, shared, menu, round };
