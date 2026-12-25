// Sums for the drawings on your screen (ink.js): where a thing really begins and ends, and how far the page has been scrolled
// since. Only numbers in here, no windows, so tests/follow.test.js can check them. A picture is { w, h, d }: d is how light each dot is.

// Claude's box round something is often a few dots off. This one ends where the thing ends: it takes in what is cut through and
// leaves out what is empty. When there is no clear end near by, that side stays where it was.
function snug(img, box) {
  let [x1, y1, x2, y2] = box.map(Math.round); const bw = x2 - x1, bh = y2 - y1; if (bw < 4 || bh < 4 || bw > 900 || bh > 260) return box;
  const far = Math.round(Math.min(22, 6 + bh * 0.4)), wide = Math.round(Math.min(36, 8 + bh * 1.3)), L = Math.max(0, x1 - wide), T = Math.max(0, y1 - far), R = Math.min(img.w, x2 + wide), B = Math.min(img.h, y2 + far), at = (x, y) => img.d[y * img.w + x];
  const many = new Uint32Array(32); for (let y = T; y < B; y++) for (let x = L; x < R; x++) many[at(x, y) >> 3]++; const ground = many.indexOf(Math.max(...many)) * 8 + 4;
  const ink = (x, y) => Math.abs(at(x, y) - ground) > 26, column = (x, a, b) => { for (let y = a; y < b; y++) if (ink(x, y)) return true; return false; }, row = (y, a, b) => { for (let x = a; x < b; x++) if (ink(x, y)) return true; return false; };
  // Outwards while something goes on, over gaps no wider than between two letters; inwards over what is empty.
  const side = (from, step, end, full, gap) => { let p = from, seen = from, empty = 0; for (let k = 1; k <= gap && !full(p) && full(from - step * k); k++) if (full(from + step) || full(from + step * gap)) { p = from - step * k; break; } if (full(p)) { while (p !== end && empty <= gap) { p += step; if (full(p)) { seen = p; empty = 0; } else empty++; } return p === end ? null : seen; } while (!full(p) && Math.abs(p - from) < 400) p -= step; return p; };
  const gx = bh < 30 ? 2 : 4, l = side(Math.max(L, x1), -1, L, (x) => column(x, Math.max(T, y1), Math.min(B, y2)), gx), r = side(Math.min(R - 1, x2), 1, R - 1, (x) => column(x, Math.max(T, y1), Math.min(B, y2)), gx);
  if (l !== null) x1 = l; if (r !== null) x2 = r + 1; if (x2 - x1 < 5) return box;
  const t = side(Math.max(T, y1), -1, T, (y) => row(y, x1, x2), 1), b = side(Math.min(B - 1, y2), 1, B - 1, (y) => row(y, x1, x2), 1); if (t !== null) y1 = t; if (b !== null) y2 = b + 1;
  return y2 - y1 < 4 ? box : [x1, y1, x2, y2];
}

// A strip of the screen as wide as the drawing and as high as the screen, in WIDE cells across; every row stays a row.
const WIDE = 40;
function strip(rgba, w, h) {
  const out = new Uint8Array(WIDE * h), sums = new Float32Array(WIDE * h);
  for (let c = 0; c < WIDE; c++) { const a = Math.floor((c * w) / WIDE), b = Math.max(a + 1, Math.floor(((c + 1) * w) / WIDE)); for (let y = 0; y < h; y++) { let s = 0; for (let x = a, i = (y * w + a) * 4; x < b; x++, i += 4) s += rgba[i] * 0.3 + rgba[i + 1] * 0.59 + rgba[i + 2] * 0.11; sums[y * WIDE + c] = s / (b - a); } }
  for (let y = 0; y < h; y++) for (let c = 0; c < WIDE; c++) out[y * WIDE + c] = (sums[Math.max(0, y - 1) * WIDE + c] + sums[y * WIDE + c] * 2 + sums[Math.min(h - 1, y + 1) * WIDE + c]) / 4;
  return out;
}
// The cells that say something about up and down: where it changes from one row to the next. some: no more than about this many, spread out.
function telling(d, h, some = 1e9, y1 = 2, y2 = h - 2, c1 = 0, c2 = WIDE) {
  const all = []; for (let y = Math.max(2, y1); y < Math.min(h - 2, y2); y++) for (let c = c1; c < c2; c++) { const i = y * WIDE + c, by = Math.abs(d[i + WIDE * 2] - d[i - WIDE * 2]); if (by > 9) all.push(y, c, d[i], 5 + by * 0.22); }
  const n = all.length / 4; if (n <= some) return Float32Array.from(all); const out = new Float32Array(some * 4); for (let k = 0; k < some; k++) { const j = Math.floor((k * n) / some) * 4; for (let q = 0; q < 4; q++) out[k * 4 + q] = all[j + q]; } return out;
}
// How much of those cells is found again, moved by s rows: 0 to 1, and how many of them could be looked at.
function found(cells, d, h, s) {
  let on = 0, same = 0; for (let k = 0; k < cells.length; k += 4) { const y = cells[k] + s; if (y < 0 || y >= h) continue; on++; if (Math.abs(d[y * WIDE + cells[k + 1]] - cells[k + 2]) < cells[k + 3]) same++; }
  return { on, part: on ? same / on : 0 };
}

// Follows one drawing. first: the strip as it was when Claude looked; y1, y2, c1, c2: the thing itself in it. look(strip) gives
// { by: rows it has moved, sure, top, foot: between which rows the page moves }.
class Follow {
  constructor(first, h, { y1, y2, c1 = 0, c2 = WIDE }) {
    Object.assign(this, { h, by: 0, top: 0, foot: h, first }); this.keys = [this.key(first, 0)]; this.own = telling(first, h, 400, Math.floor(y1) - 3, Math.ceil(y2) + 3, c1, c2); this.all = telling(first, h, 6000); this.steady = 0;
  }
  key(d, off) { return { off, few: telling(d, this.h, 420), many: telling(d, this.h, 5000) }; }
  get blind() { return this.keys[0].few.length < 60 * 4; } // nothing there to hold on to
  look(d) {
    const { h } = this; if (this.blind) return { by: 0, sure: true, top: 0, foot: h };
    const near = this.keys.reduce((a, k) => (Math.abs(k.off - this.by) < Math.abs(a.off - this.by) ? k : a)), was = this.by - near.off; let s = was, now = found(near.many, d, h, was);
    if (now.part < 0.86) { // it moved: every place it could be
      const n = near.few.length / 4, all = new Map(), tries = (from, to) => { let best = -1; for (let q = Math.max(from, 40 - h); q < Math.min(to, h - 40); q++) { const f = found(near.few, d, h, q); if (f.on < n * 0.22) continue; const v = f.part - 0.08 * (1 - f.on / n) - Math.min(0.04, (Math.abs(q - was) / h) * 0.04); all.set(q, v); if (v > best) { best = v; s = q; } } return best; };
      let top = tries(was - 160, was + 161); if (top < 0.72) { // near by first: a wheel goes in small steps. A leap has to be clear: no other place that is almost as good, because a list looks like itself a little further on
        if (this.wait > 0) { this.wait--; return { by: this.by, sure: false, top: this.top, foot: this.foot }; } // it wasn't there a moment ago: looking everywhere is a lot of work, so not every time
        top = tries(-h, h); let next = 0; for (const [q, v] of all) if (Math.abs(q - s) > 6 && v > next) next = v; if (Math.abs(s - was) > 160 && (top < 0.58 || top - next < 0.12)) { this.steady = 0; this.wait = 9; return { by: this.by, sure: false, top: this.top, foot: this.foot }; }
      }
      now = { part: 0 }; for (let q = s - 1, from = s; q <= from + 1; q++) { const f = found(near.many, d, h, q); if (f.part > now.part) { now = f; s = q; } }
    }
    if (now.part < 0.55) { this.steady = 0; this.wait = 9; return { by: this.by, sure: false, top: this.top, foot: this.foot }; }
    this.wait = 0; const by = near.off + s; this.steady = by === this.by ? this.steady + 1 : 0; this.by = by;
    if (Math.abs(s) > h * 0.3 && now.part > (this.steady > 1 ? 0.7 : 0.82) && this.keys.length < 24 && !this.keys.some((k) => Math.abs(k.off - by) < h * 0.2)) this.keys.push(this.key(d, by)); // far from where it began: hold on to what is there now
    if (Math.abs(by) > 5 && this.own.length > 40) { const still = found(this.own, d, h, 0).part, there = found(this.own, d, h, by); if (still > 0.8 && still > (there.on ? there.part : 0) + 0.2) return { by: 0, sure: true, top: 0, foot: h }; } // it is on a bar that stays where it is
    if (Math.abs(by) > 24 && Math.abs(by) < h * 0.6 && (this.steady === 1 || !this.top_)) { this.top_ = true; this.edges(d); }
    return { by, sure: true, top: Math.abs(by) > 5 ? this.top : 0, foot: Math.abs(by) > 5 ? this.foot : h };
  }
  // Above top and below foot the screen stays as it was (the bars of a browser, a taskbar): the drawing goes behind those.
  edges(d) {
    const { h, all } = this, stay = new Float32Array(h + 1); for (let k = 0; k < all.length; k += 4) { const y = all[k], c = all[k + 1], was = all[k + 2], ok = all[k + 3]; if (Math.abs(d[y * WIDE + c] - was) < ok) stay[y] += 1; else stay[y] -= 1; }
    let sum = 0, best = 0, top = 0; for (let y = 0; y < h * 0.5; y++) { sum += stay[y]; if (sum > best) { best = sum; top = y + 1; } } sum = best = 0; let foot = h; for (let y = h - 1; y > h * 0.5; y--) { sum += stay[y]; if (sum > best) { best = sum; foot = y; } }
    this.top = top; this.foot = foot;
  }
}
if (typeof module !== 'undefined') module.exports = { snug, strip, telling, found, Follow, WIDE };
