// Solids for the 3D view on the whiteboard, out of a line such as "box 60 40 4 at 0 0 2 turn 0 0 45". Only sums: no drawing in here,
// so tests/solid.test.js can check them. A solid is { pos, nor }: triangles, three corners each, with which way every corner faces. In mm, z is up.
const AROUND = 48;
const rad = (d) => (d * Math.PI) / 180, area2 = (p) => p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return s + x * v - u * y; }, 0);

// A flat outline, maybe with holes, cut into triangles: ears are cut off until nothing is left.
function flat(outer, holes = []) {
  let p = area2(outer) < 0 ? outer.slice().reverse() : outer.slice(); const crosses = ([ax, ay], [bx, by], [cx, cy], [dx, dy]) => { const o = (px, py, qx, qy, rx, ry) => Math.sign((qx - px) * (ry - py) - (qy - py) * (rx - px)); return o(ax, ay, bx, by, cx, cy) !== o(ax, ay, bx, by, dx, dy) && o(cx, cy, dx, dy, ax, ay) !== o(cx, cy, dx, dy, bx, by); };
  const same = (a, b) => Math.abs(a[0] - b[0]) < 1e-9 && Math.abs(a[1] - b[1]) < 1e-9, turned = holes.map((h) => (area2(h) > 0 ? h.slice().reverse() : h.slice())).sort((a, b) => Math.max(...b.map((q) => q[0])) - Math.max(...a.map((q) => q[0])));
  turned.forEach((h, n) => { // a bridge from the outline to the hole, over nothing else
    let best = null; const walls = [p, ...turned.slice(n)]; for (let i = 0; i < p.length; i++) for (let j = 0; j < h.length; j++) { const d = (p[i][0] - h[j][0]) ** 2 + (p[i][1] - h[j][1]) ** 2; if (best && d >= best.d) continue; if (walls.some((w) => w.some((a, k) => { const b = w[(k + 1) % w.length]; return !same(a, p[i]) && !same(b, p[i]) && !same(a, h[j]) && !same(b, h[j]) && crosses(p[i], h[j], a, b); }))) continue; best = { d, i, j }; }
    if (!best) throw new Error('a hole outside the shape'); const { i, j } = best; p = [...p.slice(0, i + 1), ...h.slice(j), ...h.slice(0, j + 1), ...p.slice(i)];
  });
  const out = [], turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), within = (q, a, b, c) => turn(a, b, q) >= -1e-9 && turn(b, c, q) >= -1e-9 && turn(c, a, q) >= -1e-9; let left = p.map((_, i) => i), tries = 0;
  while (left.length > 3 && tries < left.length) { const k = tries % left.length, [i, j, l] = [left[(k + left.length - 1) % left.length], left[k], left[(k + 1) % left.length]], [a, b, c] = [p[i], p[j], p[l]], t = turn(a, b, c); if (t > 1e-9 && !left.some((q) => q !== i && q !== j && q !== l && !same(p[q], a) && !same(p[q], b) && !same(p[q], c) && within(p[q], a, b, c))) { out.push([a, b, c]); left.splice(k, 1); tries = 0; } else if (Math.abs(t) <= 1e-9) { left.splice(k, 1); tries = 0; } else tries++; }
  if (left.length === 3) out.push(left.map((i) => p[i])); return out;
}
// An outline pulled up to a height. The bottom is at z = from.
function pulled(outer, holes, h, from = 0) {
  const pos = [], nor = [], add = (a, b, c, n) => { pos.push(...a, ...b, ...c); nor.push(...n, ...n, ...n); }, top = from + h;
  for (const [a, b, c] of flat(outer, holes)) { add([...a, top], [...b, top], [...c, top], [0, 0, 1]); add([...c, from], [...b, from], [...a, from], [0, 0, -1]); }
  for (const [loop, way] of [[outer, 1], ...holes.map((x) => [x, -1])]) { const q = area2(loop) * way < 0 ? loop.slice().reverse() : loop; q.forEach((a, i) => { const b = q[(i + 1) % q.length], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); if (l < 1e-9) return; const n = [dy / l, -dx / l, 0]; add([...a, from], [...b, from], [...b, top], n); add([...a, from], [...b, top], [...a, top], n); }); }
  return { pos, nor };
}
// An outline turned round the z axis, as on a potter's wheel. soft: the profile is a curve, so it is shaded as one. half: only the back of it, with a
// flat face to the front, as if it were cut open.
function turnedOn(line, soft = false, closed = false, half = false) {
  let q = line.slice(); if (closed) q = area2(q) < 0 ? q.reverse() : q; else { if (q[0][0] > 1e-9) q.unshift([0, q[0][1]]); if (q[q.length - 1][0] > 1e-9) q.push([0, q[q.length - 1][1]]); if (area2(q) < 0) q.reverse(); }
  const pos = [], nor = [], n = q.length, ends = closed ? n : n - 1, norm = (i) => { const a = q[i], b = q[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; };
  const mix = (a, b) => { const x = a[0] + b[0], z = a[1] + b[1], l = Math.hypot(x, z) || 1; return [x / l, z / l]; };
  for (let i = 0; i < ends; i++) {
    const a = q[i], b = q[(i + 1) % n], f = norm(i); if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 1e-9) continue; const na = soft && (closed || i > 0) ? mix(f, norm((i + n - 1) % n)) : f, nb = soft && (closed || i < ends - 1) ? mix(f, norm((i + 1) % n)) : f;
    for (let k = 0; k < (half ? AROUND / 2 : AROUND); k++) { const u = (k / AROUND) * 2 * Math.PI, v = ((k + 1) / AROUND) * 2 * Math.PI, P = ([r, z], t) => [r * Math.cos(t), r * Math.sin(t), z], N = ([r, z], t) => [r * Math.cos(t), r * Math.sin(t), z]; if (a[0] > 1e-9) { pos.push(...P(a, u), ...P(a, v), ...P(b, v)); nor.push(...N(na, u), ...N(na, v), ...N(nb, v)); } if (b[0] > 1e-9) { pos.push(...P(a, u), ...P(b, v), ...P(b, u)); nor.push(...N(na, u), ...N(nb, v), ...N(nb, u)); } }
  }
  if (half) for (const [a, b, c] of flat(q)) for (const [k, t] of [[1, [a, b, c]], [-1, [c, b, a]]]) for (const [r, z] of t) { pos.push(k * r, 0, z); nor.push(0, -1, 0); }
  return { pos, nor };
}
const circle = (x, y, r, n = 32) => Array.from({ length: n }, (_, i) => [x + r * Math.cos((i / n) * 2 * Math.PI), y + r * Math.sin((i / n) * 2 * Math.PI)]), oblong = (w, d) => [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]];

// "box 60 40 4 at 0 0 2 turn 0 0 45": what it is, where its own middle goes, and how it is turned (degrees round x, y and z).
const NUM = /^-?(?:\d+(?:\.\d+)?|\.\d+)$/;
function solidOf(text) {
  const words = String(text).trim().toLowerCase().split(/\s+/), kind = words.shift(), parts = { own: [] }; let into = 'own'; const holes = [];
  let half = false; for (const w of words) { if (w === 'half') half = true; else if (w === 'at' || w === 'turn') { into = w; parts[w] = []; } else if (w === 'hole') { into = 'hole'; holes.push([]); } else (into === 'hole' ? holes[holes.length - 1] : parts[into]).push(w); }
  const nums = (list, n, all) => { const v = (list || []).slice(0, n).map((w) => (NUM.test(w) ? Number(w) : NaN)); if (v.length < (all ?? n) || v.some((x) => !Number.isFinite(x) || Math.abs(x) > 5000)) throw new Error('not a number'); return v; }, size = (n) => { const v = nums(parts.own, n); if (v.some((x) => x <= 0)) throw new Error('no size'); return v; };
  const points = (list) => list.map((w) => { const v = w.split(',').map(Number); if (v.length !== 2 || v.some((x) => !Number.isFinite(x) || Math.abs(x) > 5000)) throw new Error('not a place'); return v; }); let s;
  if (kind === 'box' || kind === 'plate') { const [w, d, h] = size(3), cut = holes.map((x) => { const [a, b, r] = nums(x, 3); if (!(r > 0) || Math.abs(a) + r >= w / 2 || Math.abs(b) + r >= d / 2) throw new Error('a hole outside the shape'); return circle(a, b, r); }); s = pulled(oblong(w, d), cut, h, -h / 2); }
  else if (kind === 'cylinder') { const [r, h] = size(2); s = holes.length ? pulled(circle(0, 0, r, AROUND), holes.map((x) => circle(...nums(x, 3))), h, -h / 2) : turnedOn([[0, -h / 2], [r, -h / 2], [r, h / 2], [0, h / 2]], false, false, half); }
  else if (kind === 'tube') { const [R, r, h] = size(3); if (r >= R) throw new Error('no wall'); s = turnedOn([[r, -h / 2], [R, -h / 2], [R, h / 2], [r, h / 2]], false, true, half); }
  else if (kind === 'cone') { const v = nums(parts.own, 3, 2), [a, b, h] = v.length === 3 ? v : [v[0], 0, v[1]]; if (!(a >= 0 && b >= 0 && a + b > 0 && h > 0)) throw new Error('no size'); s = turnedOn([[0, -h / 2], ...(a ? [[a, -h / 2]] : []), ...(b ? [[b, h / 2]] : []), [0, h / 2]], false, false, half); }
  else if (kind === 'ball') { const [r] = size(1); s = turnedOn(Array.from({ length: 25 }, (_, i) => { const t = -Math.PI / 2 + (i / 24) * Math.PI; return [i % 24 ? r * Math.cos(t) : 0, r * Math.sin(t)]; }), true, false, half); }
  else if (kind === 'ring') { const [R, r] = size(2); if (r >= R) throw new Error('no hole'); s = turnedOn(circle(R, 0, r, 24), true, true, half); }
  else if (kind === 'shape') { const [h] = nums(parts.own, 1), rest = parts.own.slice(1).join(' ').split('/').map((t) => points(t.trim().split(/\s+/).filter(Boolean))); if (!(h > 0) || rest[0].length < 3) throw new Error('no shape'); s = pulled(rest[0], rest.slice(1).filter((x) => x.length > 2), h); }
  else if (kind === 'turned') { const line = points(parts.own); if (line.length < 2 || line.some(([r]) => r < 0)) throw new Error('no shape'); s = turnedOn(line, false, false, half); }
  else throw new Error('no such solid');
  if (s.pos.length > 9 * 60000) throw new Error('too much'); const open = half && /^(cylinder|tube|cone|ball|ring|turned)$/.test(kind) ? { open: true } : {}; return Object.assign(open, placed(s, parts.at ? nums(parts.at, 3) : [0, 0, 0], parts.turn ? [...nums(parts.turn, 3, 1), 0, 0].slice(0, 3) : [0, 0, 0])); // "turn 90" is "turn 90 0 0"
}
function placed({ pos, nor }, [x, y, z], [a, b, c]) {
  const [sa, ca, sb, cb, sc, cc] = [Math.sin(rad(a)), Math.cos(rad(a)), Math.sin(rad(b)), Math.cos(rad(b)), Math.sin(rad(c)), Math.cos(rad(c))], go = (l, X, Y, Z) => { const out = new Float32Array(l.length); for (let i = 0; i < l.length; i += 3) { let [p, q, r] = [l[i], l[i + 1], l[i + 2]]; [q, r] = [q * ca - r * sa, q * sa + r * ca]; [p, r] = [p * cb + r * sb, -p * sb + r * cb]; [p, q] = [p * cc - q * sc, p * sc + q * cc]; out[i] = p + X; out[i + 1] = q + Y; out[i + 2] = r + Z; } return out; };
  return { pos: go(pos, x, y, z), nor: go(nor, 0, 0, 0) };
}
// From where to where all of it goes, and how much is in it (in mm³; where two solids lie in each other that counts twice).
function sizeOf(solids) { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; let much = 0; for (const { pos: p } of solids) { for (let i = 0; i < p.length; i++) { const k = i % 3; if (p[i] < lo[k]) lo[k] = p[i]; if (p[i] > hi[k]) hi[k] = p[i]; } for (let i = 0; i < p.length; i += 9) much += (p[i] * (p[i + 4] * p[i + 8] - p[i + 5] * p[i + 7]) - p[i + 1] * (p[i + 3] * p[i + 8] - p[i + 5] * p[i + 6]) + p[i + 2] * (p[i + 3] * p[i + 7] - p[i + 4] * p[i + 6])) / 6; } return { lo, hi, much }; }
// The file a 3D printer's program reads.
function stl(solids) {
  const n = solids.reduce((s, x) => s + x.pos.length / 9, 0), b = new DataView(new ArrayBuffer(84 + n * 50)); b.setUint32(80, n, true); let at = 84;
  for (const { pos: p } of solids) for (let i = 0; i < p.length; i += 9) { const u = [p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]], v = [p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]], w = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...w) || 1; for (const x of w) { b.setFloat32(at, x / l, true); at += 4; } for (let k = 0; k < 9; k++) { b.setFloat32(at, p[i + k], true); at += 4; } at += 2; }
  return new Uint8Array(b.buffer);
}
if (typeof module !== 'undefined') module.exports = { solidOf, sizeOf, stl, flat };
