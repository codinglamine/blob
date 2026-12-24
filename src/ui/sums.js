// Reads a formula, such as 2x^2 - sin(x)/3 or C*e^(2x), and gives back something that can work it out. Written by hand on
// purpose: what Claude writes is never run as code, it can only be a sum. Used by the whiteboard, and by its tests.
const FN = { sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan, arcsin: Math.asin, arccos: Math.acos, arctan: Math.atan, sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, sec: (v) => 1 / Math.cos(v), csc: (v) => 1 / Math.sin(v), cot: (v) => 1 / Math.tan(v), ln: Math.log, log: Math.log10, exp: Math.exp, sqrt: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs, floor: Math.floor, ceil: Math.ceil, round: Math.round, sign: Math.sign, min: Math.min, max: Math.max, mod: (a, b) => ((a % b) + b) % b };
const NAMES = Object.keys(FN).sort((a, b) => b.length - a.length);

function sum(text) {
  const src = String(text).replace(/\s+/g, ' ').replace(/[·×⋅]/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-').replace(/\*\*/g, '^').replace(/²/g, '^2').replace(/³/g, '^3').replace(/π/g, 'pi').replace(/√/g, 'sqrt').replace(/^\s*(?:y|f\(x\))\s*=/, '').trim();
  if (!src || src.length > 300) throw new Error('no sum');
  const tokens = []; let i = 0;
  while (i < src.length) {
    const s = src.slice(i), num = /^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+(?![a-z(]))?/i.exec(s);
    if (s[0] === ' ') { i++; continue; }
    if (num) { tokens.push({ n: Number(num[0]) }); i += num[0].length; continue; }
    if ('+-*/^(),'.includes(s[0])) { tokens.push({ o: s[0] }); i++; continue; }
    const fn = NAMES.find((n) => s.toLowerCase().startsWith(n)); if (fn) { tokens.push({ f: fn }); i += fn.length; continue; }
    if (/^pi/i.test(s)) { tokens.push({ n: Math.PI }); i += 2; continue; }
    if (/^[a-zθαβλωφτ]/i.test(s)) { tokens.push({ v: s[0] }); i++; continue; }
    throw new Error(`"${s[0]}" is not part of a sum`);
  }
  let at = 0; const names = new Set(), peek = () => tokens[at] || {}, eat = (o) => { if (peek().o !== o) throw new Error(`"${o}" is missing`); at++; };
  const add = () => { let a = times(); while (peek().o === '+' || peek().o === '-') { const o = tokens[at++].o, l = a, r = times(); a = o === '+' ? (v) => l(v) + r(v) : (v) => l(v) - r(v); } return a; };
  const starts = () => { const t = peek(); return t.n !== undefined || t.v || t.f || t.o === '('; };
  const times = () => { let a = minus(); for (;;) { const o = peek().o, l = a; if (o === '*' || o === '/') { at++; const r = minus(); a = o === '*' ? (v) => l(v) * r(v) : (v) => l(v) / r(v); } else if (starts()) { const r = power(); a = (v) => l(v) * r(v); } else return a; } }; // 2x is 2 times x
  const minus = () => { if (peek().o === '-') { at++; const a = minus(); return (v) => -a(v); } if (peek().o === '+') { at++; return minus(); } return power(); };
  const power = () => { const a = atom(); if (peek().o !== '^') return a; at++; const b = minus(); return (v) => { const x = a(v), n = b(v); return x < 0 && Math.abs(n * 3 - Math.round(n * 3)) < 1e-9 && n % 1 && Math.round(n * 3) % 2 ? -(Math.abs(x) ** n) : x ** n; }; };
  const atom = () => {
    const t = tokens[at++]; if (!t) throw new Error('it stops halfway');
    if (t.n !== undefined) return () => t.n;
    if (t.f) { const f = FN[t.f]; let raise = null; if (peek().o === '^') { at++; raise = atom(); } let list; if (peek().o === '(') { at++; list = [add()]; while (peek().o === ',') { at++; list.push(add()); } eat(')'); } else list = [power()]; return raise ? (v) => f(...list.map((a) => a(v))) ** raise(v) : (v) => f(...list.map((a) => a(v))); }
    if (t.v) { if (t.v === 'e') { return (v) => (v.e === undefined ? Math.E : v.e); } names.add(t.v); return (v) => (v[t.v] === undefined ? NaN : v[t.v]); }
    if (t.o === '(') { const a = add(); eat(')'); return a; }
    throw new Error(`"${t.o}" is in an odd place`);
  };
  const f = add(); if (at < tokens.length) throw new Error('something is left over');
  f.names = names; return f;
}
// Round steps for the numbers along an axis: 1, 2, 5, 10, 20, ...
function ticks(from, to, about = 6) {
  const raw = (to - from) / about, ten = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 5, 10].map((k) => k * ten).find((s) => s >= raw * 0.99), out = [];
  for (let v = Math.ceil(from / step - 1e-9) * step; v <= to + step * 1e-6; v += step) out.push(Math.abs(v) < step * 1e-6 ? 0 : Number(v.toPrecision(10)));
  return out;
}
if (typeof module === 'object') module.exports = { sum, ticks };
