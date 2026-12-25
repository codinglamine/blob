// What it does when nobody asks anything: small acts, drawn on top of the blob and gone again. Each is over in a few seconds
// and costs nothing in between. float.js picks one now and then; some belong to a moment (stars, hearts, z's).
function blobActs(face, look) {
  const NS = 'http://www.w3.org/2000/svg', svg = face.el, still = matchMedia('(prefers-reduced-motion: reduce)'), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const layer = svg.appendChild(document.createElementNS(NS, 'g')); layer.setAttribute('class', 'bl-acts');
  // A little thing that flies: its shape, its way (keyframes, in the blob's own 48 by 48), how long. Gone when it is done.
  const fly = (d, way, ms, cls = 'a-body', easing = 'ease-out') => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); p.setAttribute('class', cls); layer.append(p); const a = p.animate(way, { duration: ms, easing, fill: 'both' }); a.onfinish = a.oncancel = () => p.remove(); return a.finished.catch(() => {}); };
  const at = (x, y, s = 1, o = 1, r = 0) => ({ transform: `translate(${x}px, ${y}px) rotate(${r}deg) scale(${s})`, opacity: o });
  const DROP = 'M0-3a3 3 0 1 1 0 6 3 3 0 0 1 0-6Z', HEART = 'M0 3.600C-5.400.200-4.400-3.800-2-3.800-.900-3.800-.200-3.100 0-2.300.200-3.100.900-3.800 2-3.800 4.400-3.800 5.400.200 0 3.600Z', Z = 'M-2.200-2.600h4.400L-2.200 2.600h4.400', NOTE = 'M-1.200 2.600V-3.400l4.200-1v6M-1.200 2.600a1.500 1.200 0 1 1-1.500-1.200M3 1.600a1.500 1.200 0 1 1-1.500-1.200', FLAKE = 'M0-3.200V3.200M-2.800-1.600 2.800 1.600M-2.800 1.600 2.800-1.600';
  const eyes = (cls, ms) => { svg.classList.add(cls); clearTimeout(eyes[cls]); eyes[cls] = setTimeout(() => svg.classList.remove(cls), ms); };
  const heart = (n = 1) => { for (let i = 0; i < n; i++) setTimeout(() => { const x = 10 + Math.random() * 28; fly(HEART, [at(x, 6, 0.4, 0), { ...at(x - 2, -3, 1, 1), offset: 0.3 }, at(x + 3, -15, 0.9, 0)], 1300, 'a-heart'); }, i * 220); };
  const ACTS = {
    // --- For a moment -------------------------------------------------------------------------------------
    stars() { eyes('stars', 1900); face.mouth('joy', 1900); face.hop(1); for (const [x, y, s] of [[2, 6, 1], [46, 4, 0.8], [40, -6, 0.6]]) setTimeout(() => fly('M0-4 1 -1 4 0 1 1 0 4-1 1-4 0-1-1Z', [at(x, y, 0, 0), { ...at(x, y - 2, s, 1, 40), offset: 0.4 }, at(x, y - 4, 0, 0, 90)], 900, 'a-star'), 100 + Math.random() * 500); },
    hearts() { heart(3); },
    zzz() { const x = 38, y = 6; for (let i = 0; i < 3; i++) setTimeout(() => svg.classList.contains('asleep') && fly(Z, [at(x, y, 0.5, 0), { ...at(x + 4, y - 7, 0.9, 0.9, -8), offset: 0.35 }, at(x + 11, y - 18, 1.3, 0, 8)], 2100, 'a-line'), i * 750); },
    // --- For no reason ------------------------------------------------------------------------------------
    wink() { const e = svg.querySelector('.bl-eyes ellipse:last-child'); if (!e) return; e.style.transformBox = 'fill-box'; e.style.transformOrigin = 'center'; face.mouth('near', 900); e.animate([{ transform: 'scaleY(1)' }, { transform: 'scaleY(.1)', offset: 0.25 }, { transform: 'scaleY(.1)', offset: 0.6 }, { transform: 'scaleY(1)' }], { duration: 520, easing: 'ease-in-out' }); },
    async stretch() { eyes('squint', 1000); face.mouth('yawn', 900); for (let i = 0; i < 9; i++) { face.tap(-Math.PI / 2, 0.055); await wait(75); } await wait(150); face.press(); face.blink(); },
    async sneeze() { face.mouth('oh', 420); face.gaze(0, -60); await wait(360); eyes('squint', 700); face.mouth('yawn', 380); await wait(330); face.tap(Math.PI / 2, 0.24); face.mouth('sad', 260); face.gaze(0, 60); for (const s of [-1, 1, 0.3]) fly(DROP, [at(24, 32, 0.5, 1), at(24 + s * 25, 40 + Math.random() * 9, 0.25, 0)], 460); await wait(320); face.gaze(); face.shake(); },
    async hiccup() { for (const p of [0, 900, 700]) { await wait(p); face.hop(0.75); face.mouth('oh', 170); } face.mouth('hmm', 900); face.gaze(40, -10); await wait(900); face.gaze(); },
    async bubble() { face.mouth('oh', 1700); face.gaze(20, 20); await fly('M0-5a5 5 0 1 1 0 10 5 5 0 0 1 0-10Z', [at(30, 33, 0.1, 0), { ...at(36, 34, 1, 1), offset: 0.4 }, { ...at(48, 16, 1.25, 1), offset: 0.92 }, at(49, 14, 1.7, 0)], 2300, 'a-bubble', 'ease-in-out'); face.blink(); face.mouth('near', 700); face.gaze(); },
    async juggle() { face.mouth('near', 2600); const one = (d) => wait(d).then(() => fly(DROP, [at(3, 14, 0.9, 0), { ...at(3, 14, 1, 1), offset: 0.06 }, { ...at(24, -13, 1, 1), offset: 0.28, easing: 'ease-in' }, { ...at(45, 14, 1, 1), offset: 0.5, easing: 'ease-out' }, { ...at(24, -13, 1, 1), offset: 0.72, easing: 'ease-in' }, { ...at(3, 14, 1, 1), offset: 0.94 }, at(3, 14, 0.4, 0)], 2300, 'a-body', 'linear')); const look_ = setInterval(() => face.gaze(Math.sin(performance.now() / 180) * 50, -50), 90); await Promise.all([one(0), one(380)]); clearInterval(look_); face.gaze(); face.joy(0.8, 700); },
    async hum() { eyes('squint', 2600); face.mouth('near', 2600); for (let i = 0; i < 4; i++) { face.gaze(i % 2 ? 40 : -40, 8); face.tap(i % 2 ? 0 : Math.PI, 0.06); const x = i % 2 ? 44 : 6; fly(NOTE, [at(x, 6, 0.6, 0), { ...at(x + (i % 2 ? 3 : -3), -3, 1, 1), offset: 0.3 }, at(x, -14, 1, 0, i % 2 ? 14 : -14)], 1250, 'a-line'); await wait(640); } face.gaze(); },
    async melt() { face.mouth('sleep', 2300); face.shape('puddle'); face.press(); await wait(2100); face.shape(); face.hop(0.9); face.blink(); },
    async fly() { const n = 26; face.mouth('hmm', 1900); const path = Array.from({ length: n }, (_, i) => { const a = i * 0.62, r = 27 - i * 0.55; return [24 + Math.cos(a) * r, 18 + Math.sin(a * 1.35) * r * 0.62]; }); path.push([25, 32]); const buzz = fly('M0-1a1 1 0 1 1 0 2 1 1 0 0 1 0-2Z', path.map(([x, y], i) => at(x, y, 1.4, i ? 1 : 0)), 2600, 'a-ink', 'linear'); for (let i = 0; i < n; i += 2) { const [x, y] = path[i]; face.gaze((x - 24) * 4, (y - 22) * 4); await wait(200); } face.mouth('yawn', 160); await buzz; face.press(); face.mouth('joy', 800); face.gaze(); },
    async snow() { face.gaze(0, -70); await fly(FLAKE, [at(16, -16, 0.8, 0), { ...at(20, -10, 1, 1, 60), offset: 0.3 }, at(24, 3, 1, 1, 190)], 1900, 'a-snow', 'linear'); face.mouth('oh', 300); face.tap(-Math.PI / 2, -0.08); fly(FLAKE, [at(24, 3, 1, 1, 190), at(24, 5, 0.3, 0, 190)], 420, 'a-snow'); eyes('squint', 420); await wait(500); face.gaze(); face.mouth('near', 900); },
    async peek() { face.gaze(-70, 0); face.mouth('hmm', 1700); await wait(650); face.gaze(70, 0); await wait(650); face.gaze(0, 60); face.blink(); await wait(380); face.gaze(); },
  };
  let on = false;
  return {
    async do(name) { if (still.matches || !ACTS[name]) return; try { await ACTS[name](); } catch {} },
    // One at a time, and not the same twice. In December it may snow.
    async some() { if (on || still.matches) return; const all = ['wink', 'stretch', 'sneeze', 'hiccup', 'bubble', 'juggle', 'hum', 'melt', 'fly', 'peek', 'stars', ...(new Date().getMonth() === 11 ? ['snow', 'snow'] : [])].filter((n) => n !== this.last); on = true; this.last = all[Math.floor(Math.random() * all.length)]; await this.do(this.last); on = false; },
    names: Object.keys(ACTS),
  };
}
