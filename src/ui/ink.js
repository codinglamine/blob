// Draws what Blob points at (point.js says where), one after the other: the one it talks about now is clear, the ones before go quiet.
const hits = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y, taken = [];
function label(s, box, into) { // near it, and on nothing: above, else below, else beside it. Of an arrow: behind where it begins
  const p = document.createElement('p'); p.textContent = s.label; if (s.how === 'tick') p.className = 'right'; if (s.how === 'cross') p.className = 'wrong'; into.append(p); const w = p.offsetWidth, h = p.offsetHeight, W = innerWidth, H = innerHeight;
  const [l, t, r, b] = box, d = Math.hypot(s.x2 - s.x1, s.y2 - s.y1) || 1, ux = (s.x2 - s.x1) / d, uy = (s.y2 - s.y1) / d, back = Math.abs(ux) * w * 0.5 + Math.abs(uy) * h * 0.5 + 10, mid = s.how === 'arrow' ? s.x1 - w / 2 : l, ends = [[r + 12, (t + b - h) / 2], [l - w - 12, (t + b - h) / 2]];
  const spots = [...(s.how === 'arrow' ? [[s.x1 - ux * back - w / 2, s.y1 - uy * back - h / 2]] : []), ...(/tick|cross|under|mark/.test(s.how) ? ends : []), [mid, t - h - 10], [mid, b + 11], ...ends.reverse()].map(([x, y]) => ({ x: Math.max(6, Math.min(W - w - 6, x)), y, w, h }));
  const own = { x: l, y: t, w: r - l, h: b - t }, free = spots.filter((q) => q.y > 4 && q.y + h < H - 4 && !hits(q, own) && !taken.some((o) => hits(q, o))), ok = free.find(blank) || free[0] || spots.find((q) => q.y > 4 && q.y + h < H - 4) || spots[0];
  p.style.left = f(ok.x) + 'px'; p.style.top = f(Math.max(5, ok.y)) + 'px'; taken.push(ok, own);
}
const bright = (c) => { const m = /^#([0-9a-f]{6})$/i.exec(c); if (!m) return true; const [r, g, b] = [0, 2, 4].map((i) => { const v = parseInt(m[1].slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.18; };

// The picture Claude looked at. The ring is fitted to it, and the page is compared with it to see how far it has been scrolled.
let pic = null, all = [], n = 0;
const paper = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true });
// Is there nothing to read there? Then a label can lie on it. Without a picture nobody knows, and any place is as good.
function blank(q) { if (!pic) return true; const kx = pic.w / innerWidth, ky = pic.h / innerHeight, w = Math.max(1, Math.round(q.w * kx)), h = Math.max(1, Math.round(q.h * ky)), g = paper(w, h); g.drawImage(pic.im, -Math.round(q.x * kx), -Math.round(q.y * ky)); const d = g.getImageData(0, 0, w, h).data; let low = 255, high = 0; for (let i = 0; i < d.length; i += 8) { const v = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; if (v < low) low = v; if (v > high) high = v; } return high - low < 40; }
async function see(data, source) { const im = new Image(); im.src = data; await im.decode(); pic = { data, im, w: im.naturalWidth, h: im.naturalHeight, source }; }
function fit(s) { // the box as Claude gave it, in dots of this sheet
  if (!s.raw || s.how === 'arrow' || !pic) return s; const kx = pic.w / innerWidth, ky = pic.h / innerHeight, [a, b, c, d] = [s.raw[0] * kx, s.raw[1] * ky, s.raw[2] * kx, s.raw[3] * ky], pad = 40, x0 = Math.max(0, Math.floor(a - pad)), y0 = Math.max(0, Math.floor(b - pad)), w = Math.min(pic.w, Math.ceil(c + pad)) - x0, h = Math.min(pic.h, Math.ceil(d + pad)) - y0; if (w < 8 || h < 8 || w * h > 700000) return s;
  const g = paper(w, h); g.drawImage(pic.im, -x0, -y0); const q = g.getImageData(0, 0, w, h).data, grey = new Uint8Array(w * h); for (let i = 0; i < grey.length; i++) grey[i] = q[i * 4] * 0.3 + q[i * 4 + 1] * 0.59 + q[i * 4 + 2] * 0.11;
  const t = snug({ w, h, d: grey }, [a - x0, b - y0, c - x0, d - y0]); return { ...s, x1: (t[0] + x0) / kx, y1: (t[1] + y0) / ky, x2: (t[2] + x0) / kx, y2: (t[3] + y0) / ky };
}
app.on('ink', async ({ shape, color, quiet, data, source }) => {
  const me = ++n; document.body.classList.remove('gone'); document.documentElement.style.setProperty('--it', color); document.documentElement.style.setProperty('--on-it', bright(color) ? '#0c0c0e' : '#ffffff');
  if (data && (!pic || pic.data !== data)) try { await see(data, source); } catch {}
  if (n !== me && !all.length && n > me + 6) return; if (quiet) for (const o of all) o.el.classList.add('past');
  const s = fit(shape), el = document.createElement('div'), into = document.createElement('div'), sheet = svg('svg', { class: 'sheet' }); el.className = 'one'; into.className = 'with'; el.append(into); into.append(sheet); document.body.append(el);
  let box = [s.x1, s.y1, s.x2, s.y2], lines, kind = 'pen', thick = 5, ms = 380; const W = innerWidth;
  if (s.how === 'arrow') { lines = arrow(s); box = [s.x1, s.y1, s.x1, s.y1]; } else if (s.how === 'under') { lines = [under(s)]; box[3] += 8; ms = 260; } else if (s.how === 'tick' || s.how === 'cross') { const [x, y, k] = beside(s, W); lines = s.how === 'tick' ? tick(x, y, k) : cross(x, y, k); kind = s.how === 'tick' ? 'right' : 'wrong'; thick = Math.max(4.6, k * 0.19); ms = 200; box = [Math.min(s.x1, x), Math.min(s.y1, y), Math.max(s.x2, x + k), Math.max(s.y2, y + k)]; }
  else if (s.how === 'mark') lines = [[[s.x1 - 8, (s.y1 + s.y2) / 2], [s.x2 + 8, (s.y1 + s.y2) / 2]]]; else { lines = [loop(s)]; box = [s.x1 - 14, s.y1 - 12, s.x2 + 14, s.y2 + 12]; }
  // Uncovered along the way the hand goes, so that it is drawn and doesn't just appear.
  lines.forEach((pts, i) => { const id = `h${me}-${i}`, late = s.how === 'arrow' ? [0, 300, 360][i] : i * 130, m = svg('mask', { id, maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: W, height: innerHeight }), hand = svg('path', { class: 'hand', d: line(pts), pathLength: 1 }); hand.style.setProperty('--ms', (s.how === 'arrow' && i ? 90 : ms) + 'ms'); hand.style.setProperty('--late', late + 'ms'); if (s.how === 'mark') hand.style.strokeWidth = s.y2 - s.y1 + 14; m.append(hand);
    const g = svg('g', { mask: `url(#${id})` }), d = s.how === 'mark' ? marker(s) : pen(pts, thick); if (s.how !== 'mark') g.append(svg('path', { class: 'air', d })); g.append(svg('path', { class: s.how === 'mark' ? 'marker' : kind, d })); sheet.append(m, g); });
  if (s.label) label(s, box, into);
  const o = { el, into, s, by: 0 }; all.push(o); if (pic) { hold(o); watch(); }
});

// --- Along with the page --------------------------------------------------------------------------------------
// While something is drawn it watches the strip of the screen that the drawing is in, and moves it as far as the page has moved. What it
// sees stays in this window: it is compared and forgotten, thirty times a second at most.
let eye = null, looking = false, lost = 0;
function hold(o) { // the strip as it was when Claude looked
  const { s } = o, W = innerWidth, H = innerHeight, mid = (s.x1 + s.x2) / 2, w = Math.min(W, Math.max(260, Math.min(560, Math.abs(s.x2 - s.x1) + 120))), x = Math.max(0, Math.min(W - w, mid - w / 2)); Object.assign(o, { x: Math.round(x), w: Math.round(w), g: paper(Math.round(w), H) });
  o.follow = new Follow(cut(o, pic.im, pic.w, pic.h), H, { y1: Math.min(s.y1, s.y2), y2: Math.max(s.y1, s.y2), c1: Math.max(0, Math.floor(((Math.min(s.x1, s.x2) - x) / w) * WIDE)), c2: Math.min(WIDE, Math.ceil(((Math.max(s.x1, s.x2) - x) / w) * WIDE)) });
}
function cut(o, from, w, h) { const H = innerHeight; o.g.drawImage(from, (o.x / innerWidth) * w, 0, (o.w / innerWidth) * w, h, 0, 0, o.w, H); return strip(o.g.getImageData(0, 0, o.w, H).data, o.w, H); }
async function watch() {
  if (looking || !pic || !pic.source) return; looking = true;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { mandatory: { chromeMediaSource: 'desktop', chromeMediaSourceId: pic.source, maxWidth: Math.max(pic.w, innerWidth), maxHeight: Math.max(pic.h, innerHeight), maxFrameRate: 30 } } });
    if (!looking) { stream.getTracks().forEach((t) => t.stop()); return; } const v = document.createElement('video'); v.muted = true; v.srcObject = stream; eye = { stream, v }; await v.play(); let last = 0, whole = 0, gap = 28;
    // A page moves as one: as long as the first drawing lies still, the others are only looked at twice a second. And it never works more than a third of the time.
    const next = () => { if (!eye || eye.v !== v) return; const now = performance.now(); if (now - last > gap) { last = now; const [one, ...more] = all, was = one && one.by; if (one) follow(one, v); if (!one || !one.sure || one.by !== was || now - whole > 500) { whole = now; for (const o of more) follow(o, v); } tell(); gap = Math.max(28, (performance.now() - now) * 3); } v.requestVideoFrameCallback(next); }; v.requestVideoFrameCallback(next);
  } catch (e) { looking = false; app.send('ink-blind', String(e.message || e).slice(0, 120)); }
}
function follow(o, v) {
  const r = o.follow.look(cut(o, v, v.videoWidth, v.videoHeight)); o.sure = r.sure; o.el.classList.toggle('lost', !r.sure); if (!r.sure) return;
  const ends = r.top + ' ' + r.foot; if (ends !== o.ends) { o.ends = ends; o.el.style.setProperty('--top', r.top + 'px'); o.el.style.setProperty('--foot', innerHeight - r.foot + 'px'); }
  if (r.by !== o.by) { o.by = r.by; o.into.style.transform = r.by ? `translateY(${r.by}px)` : ''; o.el.classList.add('runs'); clearTimeout(o.calm); o.calm = setTimeout(() => { o.el.classList.remove('runs'); const y1 = o.s.y1 + o.by, y2 = o.s.y2 + o.by; app.send('ink-at', { at: [o.s.x1, y1, o.s.x2, y2], last: o === all.at(-1), seen: y2 > r.top && y1 < r.foot }); }, 170); }
}
function tell() { const now = all.length && all.every((o) => o.sure === false); if (now && !lost) lost = Date.now(); if (!now) lost = 0; if (lost && Date.now() - lost > 9000) { lost = 0; app.send('ink-lost'); } } // another window, another page: it waits a moment for you to come back
function stop() { looking = false; lost = 0; if (eye) { eye.stream.getTracks().forEach((t) => t.stop()); eye.v.srcObject = null; eye = null; } }
app.on('gone', () => { stop(); document.body.classList.add('gone'); });
app.on('wipe', () => { stop(); for (const o of all) { clearTimeout(o.calm); o.el.remove(); } all = []; pic = null; taken.length = 0; document.body.classList.remove('gone'); });
app.send('ready');
