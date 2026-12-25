// Fork: liquid, drawn. A round drop whose edge rings the way a real drop's does when it is touched or moved: two, three
// or four waves round it, the finer ones quicker and gone sooner. Two waves is the whole drop pulled long or flat. No page, no picture here: blob.js, hello.js and the
// Claude panel draw with it, and the iPad has a copy.
// A shape is the edge at rest: [waves round it, how deep, turned by].
const BLOB_SHAPES = {
  drop: [[2, 0.03, 0.6], [3, 0.025, 1.2]],
  pebble: [[2, 0.1, 0.5], [3, 0.05, 2.2]],
  bean: [[2, 0.13, 2.4], [3, 0.09, 0.7]],
  puddle: [[2, 0.15, 0], [4, 0.025, 0]],
  clover: [[4, 0.1, 0.785]],
  flower: [[6, 0.065, 0.52]],
};
const BLOB_COLORS = { blue: '#62a4ff', green: '#5ccf87', pink: '#ff92bd', yellow: '#ffd45e', purple: '#a78fff', teal: '#4accc9', red: '#ff7b74', grey: '#c9cad1' };

class Liquid {
  constructor(shape = 'drop') {
    this.rest = Liquid.edge(shape); this.goal = this.rest.slice();
    this.a = [2, 3, 4].map((n) => ({ n, w: 20 * Math.sqrt((n * (n - 1) * (n + 2)) / 8), c: 0, s: 0, vc: 0, vs: 0 }));
    this.turn = 0; this.spin = 0; this.melt = 7; // melt: how fast one shape runs into another
  }
  // Six waves at most, each as a pair (cosine, sine), and last how much smaller to draw it so that it still fits.
  static edge(shape) {
    const e = new Array(13).fill(0); let deep = 0;
    for (const [n, d, by] of BLOB_SHAPES[shape] || BLOB_SHAPES.drop) { e[(n - 1) * 2] += d * Math.cos(n * by); e[(n - 1) * 2 + 1] += d * Math.sin(n * by); deep += d; }
    e[12] = 1 / (1 + deep * 0.75);
    return e;
  }
  become(shape) { this.goal = Liquid.edge(shape); }
  // Touched at an angle: how > 0 pulls it out there, < 0 pushes it in.
  poke(angle, how) { for (const m of this.a) { const v = (how * m.w) / (m.n - 1); m.vc += v * Math.cos(m.n * angle); m.vs += v * Math.sin(m.n * angle); } }
  // dt in seconds; vx, vy: how fast it moves, in its own widths a second (it stretches that way). False: it has settled.
  step(dt, vx = 0, vy = 0) {
    const fast = Math.min(0.3, Math.hypot(vx, vy) * 0.06), way = Math.atan2(vy, vx);
    let left = 0;
    for (let t = Math.min(dt, 0.05); t > 0; t -= 1 / 240) {
      const h = Math.min(t, 1 / 240);
      for (const m of this.a) {
        const tc = m.n === 2 ? fast * Math.cos(2 * way) : 0, ts = m.n === 2 ? fast * Math.sin(2 * way) : 0, k = m.w * m.w, d = m.w * 0.34;
        m.vc += ((tc - m.c) * k - m.vc * d) * h; m.vs += ((ts - m.s) * k - m.vs * d) * h;
        m.c += m.vc * h; m.s += m.vs * h;
      }
    }
    for (const m of this.a) left += Math.abs(m.c) + Math.abs(m.s) + (Math.abs(m.vc) + Math.abs(m.vs)) / m.w;
    const by = 1 - Math.exp(-dt * this.melt);
    for (let i = 0; i < 13; i++) { const d = this.goal[i] - this.rest[i]; this.rest[i] += d * by; left += Math.abs(d); }
    if (this.spin) this.turn += this.spin * dt;
    else if (this.turn) { this.turn = Math.atan2(Math.sin(this.turn), Math.cos(this.turn)) * Math.exp(-dt * 6); if (Math.abs(this.turn) < 0.004) this.turn = 0; left += Math.abs(this.turn); }
    return left > 0.004 || Math.abs(this.spin) > 0.01 || fast > 0.002;
  }
  settle() { this.rest = this.goal.slice(); for (const m of this.a) m.c = m.s = m.vc = m.vs = 0; }
  at(angle) {
    const own = angle - this.turn; let r = 1;
    for (let n = 1; n <= 6; n++) { const c = this.rest[(n - 1) * 2], s = this.rest[(n - 1) * 2 + 1]; if (c || s) r += c * Math.cos(n * own) + s * Math.sin(n * own); }
    r *= this.rest[12];
    for (const m of this.a) if (m.n > 2) r += m.c * Math.cos(m.n * angle) + m.s * Math.sin(m.n * angle);
    return Math.max(0.3, r);
  }
  points(x, y, R, n = 24) {
    const { c, s } = this.a[0], m = Math.min(0.55, Math.hypot(c, s)), way = Math.atan2(s, c) / 2, ux = Math.cos(way), uy = Math.sin(way), long = Math.exp(m), thin = 1 / long;
    return Array.from({ length: n }, (_, i) => {
      const t = (i / n) * Math.PI * 2, r = R * this.at(t), px = r * Math.cos(t), py = r * Math.sin(t), a = (px * ux + py * uy) * long, b = (py * ux - px * uy) * thin;
      return [x + a * ux - b * uy, y + a * uy + b * ux];
    });
  }
  path(x, y, R, n) { return smooth(this.points(x, y, R, n)); }
}
// A closed line through the points, without corners.
function smooth(p) {
  const f = (v) => v.toFixed(2), n = p.length; let d = `M${f(p[0][0])} ${f(p[0][1])}`;
  for (let i = 0; i < n; i++) {
    const a = p[(i + n - 1) % n], b = p[i], c = p[(i + 1) % n], e = p[(i + 2) % n];
    d += `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}`;
  }
  return d + 'Z';
}
// The neck between two drops that are close enough to hold on to each other; '' when they have let go.
function neck(x1, y1, r1, x2, y2, r2, reach = 2.2) {
  const d = Math.hypot(x2 - x1, y2 - y1), far = r1 + r2 * reach;
  if (!r1 || !r2 || d > far || d <= Math.abs(r1 - r2)) return '';
  const u1 = d < r1 + r2 ? Math.acos((r1 * r1 + d * d - r2 * r2) / (2 * r1 * d)) : 0, u2 = d < r1 + r2 ? Math.acos((r2 * r2 + d * d - r1 * r1) / (2 * r2 * d)) : 0;
  const w = Math.atan2(y2 - y1, x2 - x1), m = Math.acos((r1 - r2) / d), v = 0.5;
  const a1 = w + u1 + (m - u1) * v, a2 = w - u1 - (m - u1) * v, a3 = w + Math.PI - u2 - (Math.PI - u2 - m) * v, a4 = w - Math.PI + u2 + (Math.PI - u2 - m) * v;
  const at = (x, y, r, a) => [x + r * Math.cos(a), y + r * Math.sin(a)];
  const p1 = at(x1, y1, r1, a1), p2 = at(x1, y1, r1, a2), p3 = at(x2, y2, r2, a3), p4 = at(x2, y2, r2, a4);
  const k = Math.min(v * 2.4, Math.hypot(p1[0] - p3[0], p1[1] - p3[1]) / (r1 + r2)) * Math.min(1, (d * 2) / (r1 + r2)), h1 = r1 * k, h2 = r2 * k, q = Math.PI / 2;
  const c1 = at(...p1, h1, a1 - q), c2 = at(...p2, h1, a2 + q), c3 = at(...p3, h2, a3 + q), c4 = at(...p4, h2, a4 - q), f = (z) => z.map((n) => n.toFixed(2)).join(' ');
  return `M${f(p1)}C${f(c1)} ${f(c3)} ${f(p3)}L${f(p4)}C${f(c4)} ${f(c2)} ${f(p2)}Z`;
}
if (typeof module === 'object') module.exports = { BLOB_SHAPES, BLOB_COLORS, Liquid, smooth, neck };
