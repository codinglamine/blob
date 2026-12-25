// Blob's pen: rings, lines, arrows, ticks and crosses, as the edges of a line that is thick and thin.
// It is a felt pen: thin where it is put down and lifted, and a little uneven.
const svg = (name, set) => { const e = document.createElementNS('http://www.w3.org/2000/svg', name); for (const [k, v] of Object.entries(set)) e.setAttribute(k, v); return e; };
const f = (n) => Math.round(n * 10) / 10, line = (pts) => 'M' + pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L');
// A line with a thickness: the places it goes through, and how thick it is there. This gives the edge of it.
function pen(pts, thick = 5, ends = [0.45, 0.35]) {
  const n = pts.length - 1, a = [], b = [];
  pts.forEach(([x, y], i) => { const [px, py] = pts[Math.max(0, i - 1)], [qx, qy] = pts[Math.min(n, i + 1)], d = Math.hypot(qx - px, qy - py) || 1, t = i / n, w = (thick / 2) * Math.min(1, ends[0] + t * 5, ends[1] + (1 - t) * 4) * (1 + 0.13 * Math.sin(t * 9 + 1)); a.push([x - ((qy - py) / d) * w, y + ((qx - px) / d) * w]); b.unshift([x + ((qy - py) / d) * w, y - ((qx - px) / d) * w]); });
  return line([...a, ...b]) + 'Z';
}
// Round a word or a button: a loop, as you would draw it. Round something large: along its sides, with round corners. Both end a little past where they began.
function loop({ x1, y1, x2, y2 }) {
  const w = x2 - x1, h = y2 - y1, cx = (x1 + x2) / 2, cy = (y1 + y2) / 2, small = h < 90 && w < 340, flat = small ? (w / h > 3 ? 3.4 : 2.7) : 0, pts = [];
  if (small) { const a = w / 2 + 7 + Math.min(9, w * 0.05), b = h / 2 + 7 + Math.min(5, h * 0.12); for (let i = 0; i <= 84; i++) { const t = i / 84, q = -2.15 + t * Math.PI * 2 * 1.075, c = Math.cos(q), s = Math.sin(q), out = 1 + (t - 0.5) * 0.045, tilt = c * -b * 0.07; pts.push([cx + Math.sign(c) * Math.abs(c) ** (2 / flat) * a * out, cy + Math.sign(s) * Math.abs(s) ** (2 / flat) * b * out + tilt]); } return pts; }
  const l = x1 - 7, t = y1 - 6, r = x2 + 7, u = y2 + 6, k = Math.min(18, (r - l) / 4, (u - t) / 3), from = l + Math.min(70, (r - l) * 0.3), go = (ax, ay, bx, by) => { const n = Math.max(2, Math.round(Math.hypot(bx - ax, by - ay) / 14)); for (let i = 0; i < n; i++) pts.push([ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n]); }, turn = (x, y, q) => { for (let i = 0; i < 7; i++) { const e = q + (i / 7) * (Math.PI / 2); pts.push([x + Math.cos(e) * k, y + Math.sin(e) * k]); } };
  go(from, t + 1, r - k, t); turn(r - k, t + k, -Math.PI / 2); go(r, t + k, r, u - k); turn(r - k, u - k, 0); go(r - k, u, l + k, u); turn(l + k, u - k, Math.PI / 2); go(l, u - k, l, t + k); turn(l + k, t + k, Math.PI); go(l + k, t, from + 18, t - 2); pts.push([from + 18, t - 2]); return pts;
}
const curve = ([ax, ay], [bx, by], [cx, cy], n = 30) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, o = 1 - t; return [o * o * ax + 2 * o * t * bx + t * t * cx, o * o * ay + 2 * o * t * by + t * t * cy]; });
const under = ({ x1, x2, y2 }) => { const w = x2 - x1, y = y2 + 4; return Array.from({ length: 31 }, (_, i) => { const t = i / 30; return [x1 - 1 + t * (w + 2), y + Math.sin(t * 5.2 + 0.4) * Math.min(1.6, w / 90) - t * 1.2]; }); };
function arrow({ x1, y1, x2, y2 }) { // a light bend, and the point just before the thing
  const d = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / d, uy = (y2 - y1) / d, bend = Math.min(60, d * 0.14), mid = [(x1 + x2) / 2 + uy * bend, (y1 + y2) / 2 - ux * bend], end = [x2 - ux * 5, y2 - uy * 5];
  const way = Math.atan2(end[1] - mid[1], end[0] - mid[0]), side = (a) => [end[0] - Math.cos(way + a) * 19, end[1] - Math.sin(way + a) * 19], [p, q] = [side(0.55), side(-0.55)]; return [curve([x1, y1], mid, end), curve(p, [end[0] * 0.55 + p[0] * 0.45 + Math.cos(way) * 2, end[1] * 0.55 + p[1] * 0.45 + Math.sin(way) * 2], end, 9), curve(end, [end[0] * 0.55 + q[0] * 0.45 + Math.cos(way) * 2, end[1] * 0.55 + q[1] * 0.45 + Math.sin(way) * 2], q, 9)];
}
// Right or wrong: beside the thing, at its end; before it when there is no room.
const beside = ({ x1, y1, x2, y2 }, W) => { const k = Math.max(20, Math.min(34, (y2 - y1) * 0.95)), x = x2 + 12 + k < W - 4 ? x2 + 12 : Math.max(4, x1 - 12 - k); return [x, (y1 + y2) / 2 - k / 2, k]; };
const tick = (x, y, k) => [[...curve([x, y + k * 0.55], [x + k * 0.2, y + k * 0.72], [x + k * 0.33, y + k * 0.95], 8), ...curve([x + k * 0.33, y + k * 0.95], [x + k * 0.5, y + k * 0.35], [x + k, y + k * 0.02], 14).slice(1)]];
const cross = (x, y, k) => [curve([x + k * 0.1, y + k * 0.08], [x + k * 0.5, y + k * 0.42], [x + k * 0.92, y + k * 0.94], 12), curve([x + k * 0.9, y + k * 0.06], [x + k * 0.52, y + k * 0.44], [x + k * 0.08, y + k * 0.92], 12)];
const marker = ({ x1, y1, x2, y2 }) => { const l = x1 - 5, r = x2 + 6, t = y1 - 2, b = y2 + 2; return `M${f(l)} ${f(t + 2)}L${f(l + (r - l) * 0.5)} ${f(t)}L${f(r - 2)} ${f(t + 1)}L${f(r)} ${f(t + (b - t) * 0.55)}L${f(r - 3)} ${f(b - 1)}L${f(l + (r - l) * 0.4)} ${f(b)}L${f(l + 2)} ${f(b - 1)}Z`; };
