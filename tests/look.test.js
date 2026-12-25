// The look, kept: every window, card and button takes its size, corner and letters from the one list in src/ui/look.css. This fails when
// something new brings a size of its own.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const UI = path.join(__dirname, '../src/ui'), read = (f) => fs.readFileSync(path.join(UI, f), 'utf8').replace(/\/\*[^]*?\*\//g, '');
const files = fs.readdirSync(UI).filter((f) => /\.(?:css|html)$/.test(f)), look = read('look.css');
const rules = (css) => [...css.replace(/@media[^{]*\{/g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, sel, body]) => ({ sel: sel.trim().replace(/\s+/g, ' '), body, get: (k) => { const m = [...body.matchAll(new RegExp(`(?:^|[;\\s])${k}:\\s*([^;]+)`, 'g'))].pop(); return m ? m[1].trim() : ''; } }));

test('the list is Ridge’s: a window as round as Ctrl+T, and the same curve', () => {
  for (const [k, v] of Object.entries({ '--r-window': '46px', '--r-inside': '36px', '--r-card': '24px', '--r-row': '18px', '--in': '10px', '--pad': '16px', '--text': '26px', '--curve': 'superellipse(1.71)' })) assert.match(look, new RegExp(`${k}: ${v.replace(/[()]/g, '\\$&')}`), k);
});
test('every window has that shape', () => {
  for (const f of ['panel.css', 'board.css', 'large.css']) { const card = rules(read(f)).find((r) => r.sel === '#card' && r.get('border-radius')); assert.equal(card.get('border-radius'), 'var(--r-window)', f); assert.equal(card.get('corner-shape'), 'var(--curve)', f); }
});
test('no corner that isn’t in the list, a circle or fully round', () => {
  const bad = [];
  for (const f of files) for (const r of rules(read(f))) {
    const v = r.get('border-radius'); if (!v || /^(?:var\(--(?:r-window|r-inside|r-card|r-row|r-small|pad|b-40|b-36|b-32|b-28)\)|50%|inherit|0)$/.test(v)) continue;
    const px = /^([\d.]+)px$/.exec(v), h = /^([\d.]+)px$/.exec(r.get('height') || r.get('min-height')), n = px && Number(px[1]);
    if (n && (n <= 12 || (h && Math.abs(n * 2 - Number(h[1])) <= 1) || [14, 16, 20, 22].includes(n))) continue; bad.push(`${f}  ${r.sel}  ${v}`); // small things, and pills: half as round as they are high
  }
  assert.deepEqual(bad, []);
});
test('big corners are drawn as one curve, not as a quarter circle', () => {
  const bad = []; for (const f of files) for (const r of rules(read(f))) if (/var\(--(?:r-(?:window|inside|card|row)|b-\d\d)\)/.test(r.get('border-radius')) && !r.get('corner-shape')) bad.push(`${f}  ${r.sel}`);
  assert.deepEqual(bad.filter((b) => !/#todo-new input|#sidebar/.test(b)), []);
});
test('no button is a half circle: each has the curve of the cards, as its height wants it', () => {
  const bad = []; for (const f of files) for (const r of rules(read(f))) { const h = /^(28|32|36|40)px$/.exec(r.get('height')); if (!h || !/\b(?:button|btn|yes|no|chip|round|onboard|again|ib|copy|help|copy-code)\b/.test(r.sel) || /::|svg|\.face|\.tile/.test(r.sel)) continue; const v = r.get('border-radius'); if (v && ![`var(--b-${h[1]})`, 'var(--r-row)'].includes(v)) bad.push(`${f}  ${r.sel}  ${v}`); }
  assert.deepEqual(bad, []);
});
test('every icon comes out of icons.js', () => {
  const bad = []; for (const f of fs.readdirSync(UI).filter((x) => /\.(?:js|html)$/.test(x) && !/^(?:icons|blob|acts|liquid|pen|solid|model|graph|fx|float|ink|fluffy)\./.test(x))) for (const m of fs.readFileSync(path.join(UI, f), 'utf8').matchAll(/<svg viewBox="0 0 24 24">(.{0,60})/g)) if (!/m5 12\.500|M3\.200 2\.600|circle/.test(m[1])) bad.push(`${f}  ${m[1]}`);
  assert.deepEqual(bad, []);
});
test('San Francisco everywhere, Inter only behind it', () => {
  const bad = []; for (const f of files) for (const m of read(f).matchAll(/font(?:-family)?:\s*([^;}]+)/g)) { const v = m[1]; if (/^(?:inherit|var\()/.test(v) || !/['"]|serif|system-ui/.test(v) || /@font-face/.test(v) || /^'(?:Inter|SF Pro (?:Text|Display|Rounded))'$/.test(v)) continue; if (!/^[^']*'SF Pro/.test(v) && !/Cascadia|var\(--(?:title|round)\)/.test(v)) bad.push(`${f}  ${v.slice(0, 80)}`); }
  assert.deepEqual(bad, []);
});
test('no style file stops halfway', () => {
  for (const f of files) { const css = f.endsWith('.css') ? read(f) : [...read(f).matchAll(/<style>([^]*?)<\/style>/g)].map((m) => m[1]).join('\n'); assert.equal((css.match(/\{/g) || []).length, (css.match(/\}/g) || []).length, f); }
});
test('buttons are 28, 32, 36 or 40 high', () => {
  const bad = []; for (const f of files) for (const r of rules(read(f))) { if (!/\b(?:button|\.btn|\.yes|\.no|\.chip|\.round|\.onboard|\.again|#copy|\.help)\b/.test(r.sel) || /::|\bsvg\b|kbd|\.seg|\.spot|\.copy-code/.test(r.sel)) continue; const h = r.get('height'); if (h && !/^(?:28|32|36|40)px$|^(?:auto|100%|inherit)$/.test(h)) bad.push(`${f}  ${r.sel.slice(0, 60)}  ${h}`); }
  assert.deepEqual(bad, []);
});
