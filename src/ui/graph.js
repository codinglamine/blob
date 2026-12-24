// A sheet with its own measure: a graph with axes, or a blank one to draw a figure on. Everything on it is worked out again
// when a slider moves, so you can see what a number does.
const SVG = 'http://www.w3.org/2000/svg';
const node = (name, at = {}, ...kids) => { const n = document.createElementNS(SVG, name); for (const [k, v] of Object.entries(at)) if (k === 'style') n.style.cssText = v; else n.setAttribute(k, v); n.append(...kids); return n; };
const COLORS = ['blue', 'pink', 'green', 'purple', 'yellow', 'red'], INKS = [...COLORS, 'grey', 'ink'];
const nice = (v) => (Math.abs(v) >= 1e5 || (v && Math.abs(v) < 1e-3) ? v.toExponential(1) : String(Number(v.toPrecision(5)))).replace('-', '−');
let clips = 0;

class Sheet {
  // axes: with numbers along the sides. y0, y1 left out: worked out from the first line that is drawn.
  constructor({ x0, x1, y0, y1, axes, pi, labels = [] }) {
    Object.assign(this, { x0, x1, y0, y1, axes, pi, labels, items: [], names: [], things: [], vars: {}, auto: axes && !(y1 > y0), next: 0 });
    this.W = 460; this.pad = axes ? [labels[1] ? 30 : 14, 16, labels[0] ? 42 : 24, 34] : [10, 10, 10, 10]; // top, right, bottom, left. The names of the axes stand outside, where no line comes
    const wide = this.W - this.pad[1] - this.pad[3]; this.H = axes ? 230 + this.pad[0] + this.pad[2] : Math.round(Math.max(120, Math.min(380, ((y1 - y0) / (x1 - x0)) * wide)) + 20);
    if (!axes) { const k = Math.min(wide / (x1 - x0), (this.H - 20) / (y1 - y0)), over = (wide - k * (x1 - x0)) / 2; this.pad[1] += over; this.pad[3] += over; }
    const id = 'c' + ++clips; this.el = node('svg', { viewBox: `0 0 ${this.W} ${this.H}`, class: 'plot' });
    this.back = node('g'); this.front = node('g', axes ? { 'clip-path': `url(#${id})` } : {}); this.top = node('g');
    this.el.append(node('defs', {}, node('clipPath', { id }, node('rect', { x: this.pad[3], y: this.pad[0], width: this.W - this.pad[1] - this.pad[3], height: this.H - this.pad[0] - this.pad[2] }))), this.back, this.front, this.top);
    if (this.auto) [this.y0, this.y1] = [-1, 1];
    if (axes) this.frame();
  }
  X(x) { return this.pad[3] + ((x - this.x0) / (this.x1 - this.x0)) * (this.W - this.pad[1] - this.pad[3]); }
  Y(y) { return this.H - this.pad[2] - ((y - this.y0) / (this.y1 - this.y0)) * (this.H - this.pad[0] - this.pad[2]); }
  frame() {
    const { x0, x1, y0, y1 } = this, l = this.X(x0), r = this.X(x1), t = this.Y(y1), b = this.Y(y0), ax = this.Y(Math.max(y0, Math.min(y1, 0))), ay = this.X(Math.max(x0, Math.min(x1, 0)));
    const q = Math.PI / 2, xs = this.pi ? ticks(x0 / q, x1 / q, 8).filter((v) => Number.isInteger(v)).map((v) => [v * q, piName(v)]) : ticks(x0, x1, 7).map((v) => [v, nice(v)]);
    const k = [];
    for (const [v, s] of xs) { k.push(node('path', { class: 'grid', d: `M${this.X(v)} ${t}V${b}` })); if (v || ay <= l + 1) k.push(Object.assign(node('text', { x: this.X(v), y: Math.min(b + 14, ax + 14), 'text-anchor': 'middle' }), { textContent: s })); }
    for (const v of ticks(y0, y1, 5)) { k.push(node('path', { class: 'grid', d: `M${l} ${this.Y(v)}H${r}` })); if (v || ax >= b - 1) k.push(Object.assign(node('text', { x: Math.max(l - 6, ay - 6), y: this.Y(v) + 4, 'text-anchor': 'end' }), { textContent: nice(v) })); }
    k.push(node('path', { class: 'axis', d: `M${l} ${ax}H${r}M${ay} ${b}V${t}` }));
    const [nx, ny] = this.labels; if (nx) k.push(Object.assign(node('text', { class: 'ink', x: r, y: b + 34, 'text-anchor': 'end' }), { textContent: nx })); if (ny) k.push(Object.assign(node('text', { class: 'ink', ...(ay > l + 20 ? { x: ay, 'text-anchor': 'middle' } : { x: l - 28 }), y: t - 14 }), { textContent: ny }));
    this.cross = [...(ax < b - 1 ? [[l, ax, r, ax]] : []), ...(ay > l + 1 ? [[ay, b, ay, t]] : [])];
    this.ticks = k.filter((e) => e.tagName === 'text' && !e.classList.contains('ink')).map((e) => { const x = +e.getAttribute('x'), y = +e.getAttribute('y'), w = e.textContent.length * 6.2; return e.getAttribute('text-anchor') === 'end' ? [x - w, y - 9, x, y + 2] : [x - w / 2, y - 9, x + w / 2, y + 2]; });
    this.back.replaceChildren(...k);
  }
  color(c) { return `color: var(--${c || COLORS[this.next++ % COLORS.length]})`; }
  num(text) { const f = sum(text); return () => f(this.vars); }
  put(item) { this.items.push(item); item.draw(); this.settle(); return item.els; }
  redraw() { for (const i of this.items) i.draw(); this.settle(); }
  slide(name, from, to, start) { this.vars[name] = start; this.redraw(); return { from, to, set: (v) => { this.vars[name] = v; this.redraw(); } }; }
  fit(f) { // the height it needs for this line, without its few wildest points
    if (!this.auto) return; this.auto = false; const v = [];
    for (let i = 0; i <= 160; i++) { const y = f({ ...this.vars, x: this.x0 + ((this.x1 - this.x0) * i) / 160, t: this.x0 + ((this.x1 - this.x0) * i) / 160 }); if (Number.isFinite(y)) v.push(y); }
    v.sort((a, b) => a - b); if (!v.length) return; let lo = v[Math.floor(v.length * 0.02)], hi = v[Math.ceil(v.length * 0.98) - 1]; if (lo > 0 && lo < hi * 0.5) lo = 0; if (hi < 0 && hi > lo * 0.5) hi = 0; if (hi - lo < 1e-9) { lo -= 1; hi += 1; }
    const air = (hi - lo) * 0.12; this.y0 = lo - (lo ? air : air / 2); this.y1 = hi + air; this.frame();
  }
  // Points into a line; it lifts the pen where there is a gap.
  path(points) {
    const high = this.y1 - this.y0; let d = '', up = true, was = null;
    for (const [x, y] of points) {
      if (!Number.isFinite(x) || !Number.isFinite(y)) { up = true; was = null; continue; }
      if (was !== null && Math.abs(y - was) > high * 1.5 && Math.sign(y - this.y0 - high / 2) !== Math.sign(was - this.y0 - high / 2)) up = true;
      d += `${up ? 'M' : 'L'}${this.X(x).toFixed(1)} ${this.Y(Math.max(this.y0 - high * 3, Math.min(this.y1 + high * 3, y))).toFixed(1)}`; up = false; was = y;
    }
    return d || 'M0 0';
  }
  // A name beside what it belongs to. spots(): places it could have, as [x, y, which side it hangs on, how much less good].
  // settle() gives each the best one where it lies over nothing: no line, no dot, no number and no other name.
  name(text, c, spots, rank = 2) { const t = node('text', { class: 'name late', style: c }), g = node('g', { class: 'tag' }, t); t.textContent = text; const n = { g, t, spots, rank, wide: text.length * 7 }; this.names.push(n); return n; }
  settle() {
    const segs = this.items.map((i) => i.p && [i.p, pieces(i.p.getAttribute('d'))]).filter(Boolean), dots = this.items.filter((i) => i.at).map((i) => [...i.at(), i.run ? 8 : 0]), taken = [];
    for (const n of [...this.names].sort((a, b) => a.rank - b.rank)) {
      let w = n.wide; try { w = n.t.getComputedTextLength() || w; } catch {} n.wide = w; let best = null;
      const L = this.axes ? this.pad[3] + 3 : 3, R = this.W - (this.axes ? 6 : 3), T = this.axes ? this.pad[0] + 1 : 2, B = this.H - (this.axes ? this.pad[2] + 2 : 3);
      for (const [x_, y_, hang = 'start', less = 0] of n.spots()) {
        let x = hang === 'end' ? x_ - w : hang === 'middle' ? x_ - w / 2 : x_, y = y_; x = Math.max(3, Math.min(this.W - 3 - w, x)); y = Math.max(12, Math.min(this.H - 5, y));
        const b = [x - 2, y - 11, x + w + 2, y + 4]; let cost = less + Math.hypot(x - (hang === 'end' ? x_ - w : hang === 'middle' ? x_ - w / 2 : x_), y - y_) * 2;
        if (b[0] < L || b[2] > R || b[1] < T || b[3] > B) cost += 45;
        for (const o of taken) if (b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]) cost += 260;
        for (const [x1, y1, r] of dots) if (x1 > b[0] - 6 - r && x1 < b[2] + 6 + r && y1 > b[1] - 5 - r && y1 < b[3] + 5 + r) cost += 130;
        for (const s of this.cross || []) if (crosses(s, b)) cost += 40;
        for (const o of this.ticks || []) if (b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]) cost += 90;
        if (best && cost >= best.cost) continue;
        for (const [, list] of segs) { if (list.some((s) => crosses(s, b))) cost += 100; if (best && cost >= best.cost) break; }
        if (n.at) cost += Math.min(12, Math.hypot(n.at[0] - x, n.at[1] - y) * 0.1); // while a slider moves it stays where it is, if it can
        if (!best || cost < best.cost) best = { cost, x, y, b };
      }
      n.g.style.display = best ? '' : 'none'; if (!best) continue;
      taken.push(best.b); if (!n.at || n.at[0] !== best.x || n.at[1] !== best.y) { n.at = [best.x, best.y]; n.g.style.transform = `translate(${best.x.toFixed(1)}px, ${best.y.toFixed(1)}px)`; }
    }
  }
  // Something it can point at. at(): the places on it where the pointer may touch it; one place, or a few.
  thing(name, els, at, tag) { if (name) this.things.push({ name, els, at, tag }); }
  // Where the pointer touches it, and to which side the pointer lies, so that it covers no name and no dot. Close to its name.
  touch(t) {
    const all = t.at(), list = typeof all[0] === 'number' ? [all] : all, one = list.length === 1, tag = t.tag && t.tag.at ? [t.tag.at[0] + t.tag.wide / 2, t.tag.at[1] - 4] : null; let best = null;
    for (const [x, y] of list) {
      if (!one && (x < this.pad[3] + 4 || x > this.W - this.pad[1] - 4 || y < this.pad[0] + 4 || y > this.H - this.pad[2] - 4)) continue;
      for (const [fx, fy, less] of [[1, 1, 0], [-1, 1, 3], [1, -1, 8], [-1, -1, 11]]) {
        const b = [fx < 0 ? x - 27 : x - 1, fy < 0 ? y - 27 : y - 1, fx < 0 ? x + 1 : x + 27, fy < 0 ? y + 1 : y + 27]; let cost = less + (tag ? Math.hypot(x - tag[0], y - tag[1]) * 0.3 : 0) + (b[2] > this.W || b[0] < 0 || b[3] > this.H || b[1] < 0 ? 80 : 0);
        for (const n of this.names) if (n.at && b[0] < n.at[0] + n.wide + 3 && b[2] > n.at[0] - 3 && b[1] < n.at[1] + 5 && b[3] > n.at[1] - 12) cost += 200;
        for (const i of this.items) if (i.at) { const [cx, cy] = i.at(); if (!(one && Math.hypot(cx - x, cy - y) < 1) && cx > b[0] - 5 && cx < b[2] + 5 && cy > b[1] - 5 && cy < b[3] + 5) cost += 60; }
        if (!best || cost < best.cost) best = { cost, x, y, fx, fy };
      }
    }
    return best || { x: this.W / 2, y: this.H / 2, fx: 1, fy: 1 };
  }
  // Places along a line, from where a name reads best to where it doesn't.
  along(p, best = 0.9) {
    const pts = pieces(p.getAttribute('d')).flatMap(([x, y, x2, y2]) => { const n = Math.min(60, Math.ceil(Math.hypot(x2 - x, y2 - y) / 12)); return Array.from({ length: n + 1 }, (_, k) => [x + ((x2 - x) * k) / (n || 1), y + ((y2 - y) * k) / (n || 1)]); }).filter(([x, y]) => x >= this.pad[3] - 1 && x <= this.W - this.pad[1] + 1 && y >= this.pad[0] - 1 && y <= this.H - this.pad[2] + 1); if (!pts.length) return [];
    const out = [], at = (f) => pts[Math.round(f * (pts.length - 1))];
    for (let k = 0; k <= 24; k++) { const f = k / 24, [x, y] = at(f), far = Math.abs(f - best) * 60; for (const d of [0, 7]) out.push([x, y - 9 - d, 'middle', far + d + 4], [x - 6, y - 8 - d, 'end', far + d], [x + 7, y - 8 - d, 'start', far + d], [x + 7, y + 16 + d, 'start', far + d + 2], [x - 6, y + 16 + d, 'end', far + d + 2], [x + 9 + d, y + 4, 'start', far + d + 3], [x - 9 - d, y + 4, 'end', far + d + 3], [x, y + 18 + d, 'middle', far + d + 5]); }
    return out;
  }
  around(x, y) { const out = []; for (const d of [11, 17, 24, 32]) out.push([x + d, y + 4, 'start', d], [x + d * 0.8, y - d * 0.7, 'start', d - 3], [x - d, y + 4, 'end', d + 2], [x - d * 0.8, y - d * 0.7, 'end', d], [x, y - d, 'middle', d + 1], [x, y + d + 9, 'middle', d + 3], [x + d * 0.8, y + d * 0.7 + 9, 'start', d + 2], [x - d * 0.8, y + d * 0.7 + 9, 'end', d + 4]); return out; }
  line(make, { c, cls = '', label, best, spots, close, rank }) {
    const p = node('path', { class: `line go ${cls}`, pathLength: 1, style: c }), n = label && this.name(label, c, () => (spots ? spots() : this.along(p, best)), rank); if (cls.includes('dash')) { p.removeAttribute('pathLength'); p.classList.replace('go', 'late'); p.style.setProperty('--ms', '60ms'); } else p.addEventListener('animationend', () => { p.classList.remove('go'); p.removeAttribute('pathLength'); }, { once: true });
    this.front.append(p); if (n) this.top.append(n.g); const els = n ? [p, n.g] : [p];
    this.thing(label, els, () => pieces(p.getAttribute('d')).flatMap(([x, y, x2, y2]) => (Math.hypot(x2 - x, y2 - y) > 30 ? [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9] : [0]).map((f) => [x + (x2 - x) * f, y + (y2 - y) * f])), n);
    return this.put({ els, p, draw: () => p.setAttribute('d', make() + (close ? 'Z' : '')) });
  }
  run(f, x) { return f({ ...this.vars, x, t: x }); }
  // --- What can be put on it --------------------------------------------------------------------------------
  plot(text, label, col) {
    const f = sum(text), N = 460, at = (i) => this.x0 + ((this.x1 - this.x0) * i) / N; this.fit(f);
    return this.line(() => this.path(Array.from({ length: N + 1 }, (_, i) => [at(i), this.run(f, at(i))])), { c: this.color(col), label });
  }
  curve(fx, fy, from, to, label, col) { const a = sum(fx), b = sum(fy), p = (t) => [a({ ...this.vars, t }), b({ ...this.vars, t })]; return this.line(() => this.path(Array.from({ length: 361 }, (_, i) => p(from() + ((to() - from()) * i) / 360))), { c: this.color(col), label, best: 0.12 }); }
  area(text, from, to, label, col) {
    const f = sum(text), c = this.color(col), p = node('path', { class: 'area', style: c }), mid = (k = 0.5, h = 0.5) => { const m = from() + (to() - from()) * k; return [this.X(m), this.Y(this.run(f, m) * h)]; };
    const n = label && this.name(label, c, () => [0.5, 0.4, 0.6, 0.3, 0.7].flatMap((k, i) => [0.5, 0.35, 0.65].map((h, l) => { const [x, y] = mid(k, h); return [x, y + 4, 'middle', i * 4 + l * 3]; })), 1); this.fit(f); this.front.append(p); if (n) this.top.append(n.g); this.thing(label, n ? [p, n.g] : [p], () => (n.at ? [n.at[0] + n.wide / 2, n.at[1] + 8] : mid()));
    return this.put({ els: [p], draw: () => { const a = from(), b = to(); p.setAttribute('d', this.path([[a, 0], ...Array.from({ length: 121 }, (_, i) => { const x = a + ((b - a) * i) / 120; return [x, this.run(f, x)]; }), [b, 0]]) + 'Z'); } });
  }
  tangent(text, at, label, col) {
    const f = sum(text), h = (this.x1 - this.x0) * 1e-5, c = this.color(col), slope = () => (this.run(f, at() + h) - this.run(f, at() - h)) / (2 * h);
    const d = node('circle', { class: 'dot', r: 4.5, style: c }), els = this.line(() => { const x = at(), y = this.run(f, x), m = slope(); return this.path(Array.from({ length: 81 }, (_, i) => { const v = this.x0 + ((this.x1 - this.x0) * i) / 80; return [v, y + m * (v - x)]; })); }, { c, cls: 'thin', label, best: 0.75 });
    this.top.prepend(d); this.put({ els: [d], at: () => [this.X(at()), this.Y(this.run(f, at()))], draw: () => { d.setAttribute('cx', this.X(at())); d.setAttribute('cy', this.Y(this.run(f, at()))); } }); return els;
  }
  slope(text, col) { // little lines that show which way y goes at every place: for a differential equation
    const f = sum(text), c = this.color(col || 'grey'), p = node('path', { class: 'line thin late', style: c }); this.back.append(p);
    return this.put({ els: [p], draw: () => { let d = ''; const kx = (this.W - this.pad[1] - this.pad[3]) / (this.x1 - this.x0), ky = (this.H - this.pad[0] - this.pad[2]) / (this.y1 - this.y0); for (let i = 0; i < 19; i++) for (let j = 0; j < 11; j++) { const x = this.x0 + ((i + 0.5) / 19) * (this.x1 - this.x0), y = this.y0 + ((j + 0.5) / 11) * (this.y1 - this.y0), m = f({ ...this.vars, x, t: x, y }); if (!Number.isFinite(m)) continue; const a = Math.atan2(m * ky, kx), X = this.X(x), Y = this.Y(y); d += `M${(X - Math.cos(a) * 7).toFixed(1)} ${(Y + Math.sin(a) * 7).toFixed(1)}L${(X + Math.cos(a) * 7).toFixed(1)} ${(Y - Math.sin(a) * 7).toFixed(1)}`; } p.setAttribute('d', d || 'M0 0'); } });
  }
  point(x, y, label, col) { const c = this.color(col || 'ink'), d = node('circle', { class: 'dot', r: 5, style: c }), at = () => [this.X(x()), this.Y(y())], n = label && this.name(label, c, () => this.around(...at()), 1); this.top.prepend(d); if (n) this.top.append(n.g); this.thing(label, n ? [d, n.g] : [d], at); return this.put({ els: [d], at, draw: () => { const [cx, cy] = at(); d.setAttribute('cx', cx); d.setAttribute('cy', cy); } }); }
  poly(list, { label, col, close, arrow, dash, fill } = {}) {
    const c = this.color(col || 'ink'), at = () => list.map(([x, y]) => [this.X(x()), this.Y(y())]), mid = () => { const p = at(); if (close) return [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length + 4, 'middle']; const [a, b] = [p[0], p[p.length - 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l, s = ny > 0.2 || (Math.abs(ny) <= 0.2 && nx < 0) ? -1 : 1; return [(a[0] + b[0]) / 2 + nx * 11 * s, (a[1] + b[1]) / 2 + ny * 11 * s + 4, Math.abs(nx) > 0.5 ? (nx * s > 0 ? 'start' : 'end') : 'middle']; };
    return this.line(() => { const p = at(); let d = p.map((q, i) => `${i ? 'L' : 'M'}${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join(''); if (arrow) { const [a, b] = p.slice(-2), w = Math.atan2(b[1] - a[1], b[0] - a[0]); for (const s of [2.6, -2.6]) d += `M${b[0]} ${b[1]}L${(b[0] + Math.cos(w + s) * 10).toFixed(1)} ${(b[1] + Math.sin(w + s) * 10).toFixed(1)}`; } return d; }, { c, cls: `${dash ? 'dash' : ''} ${fill || close ? 'soft' : ''}`, label, best: 0.5, close, rank: close ? 1 : 2, spots: close ? () => { const [x, y] = mid(); return [[x, y, 'middle', 0], [x, y - 14, 'middle', 4], [x, y + 14, 'middle', 4], ...at().flatMap(([a, b]) => this.around(a, b).map((q) => [q[0], q[1], q[2], q[3] + 20]))]; } : at().length > 2 ? null : () => { const m = mid(); return [[...m, 0], ...[0.35, 0.65, 0.2, 0.8, 0.9, 0.1].flatMap((f, i) => { const [a, b] = at(), dx = (b[0] - a[0]) * (f - 0.5), dy = (b[1] - a[1]) * (f - 0.5); return [[m[0] + dx, m[1] + dy, m[2], 6 + i * 5]]; }), ...this.around((at()[0][0] + at()[1][0]) / 2, (at()[0][1] + at()[1][1]) / 2).map((q) => [q[0], q[1], q[2], q[3] + 10])]; } });
  }
  // Something that moves: a rock, a ball, a box. Its place is worked out from t, in seconds, so it speeds up and slows down as
  // the real one would. Behind it stays its way, with a mark every second. All that move on one graph start together.
  mover(kind, fx, fy, from, to, label, col) {
    const c = this.color(col), a = sum(fx), b = sum(fy), at = (t) => { const v = { ...this.vars, t }; return [this.X(a(v)), this.Y(b(v))]; }, p = node('path', { class: 'line thin dash', style: c }), marks = node('g', { class: 'marks', style: c }), g = node('g', { class: 'mover', style: c }), shape = node('path', { d: BODIES[kind] || BODIES.ball }), n = label && this.name(label, c, () => this.around(...at(item.t)).slice(8), 1);
    const every = () => { const T = to() - from(); return T <= 8 ? 1 : Math.ceil(T / 8); }, item = { els: [p, marks, g], p, run: true, from, to, t: from(), at: () => at(item.t), draw: () => {
      const T0 = from(), t = item.t, whole = Math.max(0.001, to() - T0), [x, y] = at(t); p.setAttribute('d', Array.from({ length: 61 }, (_, i) => at(T0 + ((t - T0) * i) / 60)).map(([u, v], i) => `${i ? 'L' : 'M'}${u.toFixed(1)} ${v.toFixed(1)}`).join(''));
      const so = Math.floor((t - T0) / every() + 1e-6) + 1; while (marks.childNodes.length > so) marks.lastChild.remove(); while (marks.childNodes.length < so) marks.append(node('circle', { r: 3.2 })); [...marks.childNodes].forEach((m, i) => { const [u, v] = at(T0 + i * every()); m.setAttribute('cx', u); m.setAttribute('cy', v); });
      g.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${kind === 'rock' ? ((t - T0) / whole) * 230 : 0})`);
    } };
    if (!this.clock) { this.clock = node('text', { class: 'clock', x: this.W - this.pad[1], y: this.pad[0] + 10, 'text-anchor': 'end' }); this.top.append(this.clock); this.ticks = [...(this.ticks || []), [this.W - this.pad[1] - 64, this.pad[0] - 2, this.W - this.pad[1], this.pad[0] + 14]]; }
    g.append(shape); this.front.append(p, marks); this.top.append(g); if (n) { this.top.append(n.g); n.moves = true; } this.thing(label, n ? [...item.els, n.g] : item.els, item.at); return this.put(item);
  }
  // From the beginning, in the time it really takes; a long story is told faster, a very short one slower. Gives back how long, in ms.
  play(calm) {
    cancelAnimationFrame(this.frame); const all = this.items.filter((i) => i.run), T = Math.max(...all.map((i) => i.to() - i.from())), speed = T > 5 ? T / 5 : T < 1.4 ? T / 1.4 : 1, tags = this.names.filter((n) => n.moves), t0 = performance.now(); if (!(T > 0)) return 0;
    const tick = () => { const s = calm ? T : ((performance.now() - t0) / 1000) * speed; for (const i of all) { const was = i.t; i.t = Math.min(i.to(), i.from() + s); i.draw(); if (i.t >= i.to() && was < i.t && !calm) { const shape = i.els[2].firstChild; shape.classList.remove('thud'); void shape.getBoundingClientRect(); shape.classList.add('thud'); } } this.clock.textContent = `t = ${Math.min(T, s).toFixed(1)} s`; if (s < T) this.frame = requestAnimationFrame(tick); else { this.settle(); for (const n of tags) n.g.classList.remove('off'); } };
    for (const n of tags) n.g.classList.add('off'); for (const i of all) i.t = i.from(); tick(); return (T / speed) * 1000;
  }
  circle(x, y, r, label, col, from = () => 0, to = () => 360) {
    const c = this.color(col || 'ink'), k = () => (this.X(1) - this.X(0)) * r();
    return this.line(() => { const a = (from() * Math.PI) / 180, b = (to() * Math.PI) / 180, n = 72, R = k(), cx = this.X(x()), cy = this.Y(y()); return Array.from({ length: n + 1 }, (_, i) => { const t = a + ((b - a) * i) / n; return `${i ? 'L' : 'M'}${(cx + R * Math.cos(t)).toFixed(1)} ${(cy - R * Math.sin(t)).toFixed(1)}`; }).join(''); }, { c, cls: to() - from() >= 360 ? 'soft' : '', label, rank: 1, spots: () => { const full = to() - from() >= 360, R = k(), cx = this.X(x()), cy = this.Y(y()), t0 = (((from() + to()) / 2) * Math.PI) / 180, out = full ? [[cx, cy - R - 7, 'middle', 0], [cx, cy + R + 16, 'middle', 6]] : []; for (const [i, a] of [0, 0.3, -0.3, 0.6, -0.6].entries()) for (const e of [12, 18]) { const t = t0 + (full ? Math.PI / 4 : 0) + a, X = cx + (R + e) * Math.cos(t); out.push([X, cy - (R + e) * Math.sin(t) + 4, full ? (Math.cos(t) > 0 ? 'start' : 'end') : 'middle', i * 5 + e - (full ? 4 : 12)]); } return out; } });
  }
  text(x, y, words, col) { const at = () => [this.X(x()), this.Y(y())], n = this.name(words, this.color(col || 'ink'), () => { const [a, b] = at(); return [[a, b + 4, 'middle', -30], ...[9, 16].flatMap((d) => [[a, b + 4 - d, 'middle', d], [a, b + 4 + d, 'middle', d]])]; }, 0); this.top.append(n.g); this.thing(words, [n.g], at); return this.put({ els: [n.g], draw: () => {} }); }
}
const BODIES = { rock: 'M-11 2.500 -9.500 -4 -4.500 -6.500 -1.500 -10.500 5.500 -8.500 7.500 -3.500 11.500 0 8.500 6.500 1.500 7.500 -3 10 -8.500 7Z', box: 'M-7.500 -7.500H7.500V7.500H-7.500Z', ball: 'M-8 0A8 8 0 1 1 8 0A8 8 0 1 1 -8 0Z' }; // what moves, about 17 wide
// The straight pieces of a drawn path, as [x, y, x, y], and whether one goes through a box.
function pieces(d) { const out = []; let a = null, first = null; for (const m of String(d || '').matchAll(/([MLZ])(?:(-?[\d.]+) (-?[\d.]+))?/g)) { if (m[1] === 'Z') { if (a && first) out.push([...a, ...first]); continue; } const p = [+m[2], +m[3]]; if (m[1] === 'L' && a) out.push([...a, ...p]); else first = p; a = p; } return out; }
function crosses([x1, y1, x2, y2], [l, t, r, b]) {
  if (Math.max(x1, x2) < l || Math.min(x1, x2) > r || Math.max(y1, y2) < t || Math.min(y1, y2) > b) return false;
  let lo = 0, hi = 1; for (const [p, q] of [[x1 - x2, x1 - l], [x2 - x1, r - x1], [y1 - y2, y1 - t], [y2 - y1, b - y1]]) { if (!p) { if (q < 0) return false; } else { const k = q / p; if (p < 0) lo = Math.max(lo, k); else hi = Math.min(hi, k); if (lo > hi) return false; } } return true;
}
const piName = (v) => { const a = Math.abs(v), s = v < 0 ? '−' : ''; return !v ? '0' : v % 2 ? `${s}${a === 1 ? '' : a}π/2` : `${s}${a === 2 ? '' : a / 2}π`; };
