// A small map with numbers, and the same numbers in a list. You drag it, zoom with the wheel, and press a place in one to see it in
// the other. The pieces of the map come from the app (main.js, tile), for this page itself has no internet.
//
// Everything is kept as a place on the whole world, from 0 to 1 (x to the right, y down). At zoom z the world is 256 * 2^z wide.
const maps = new Map();
const world = (lat, lon) => { const s = Math.sin((lat * Math.PI) / 180); return [(lon + 180) / 360, 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)]; };
class PlaceMap {
  constructor(id) {
    const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }; this.make = el;
    this.id = id; this.at = [0.5, 0.5]; this.z = 3; this.pieces = new Map(); this.pins = []; this.rows = []; this.on = 0;
    this.el = el('section', 'around'); this.box = el('div', 'map wait'); this.sky = el('div', 'tiles'); this.top = el('div', 'pins'); this.list = el('ol', 'spots'); const zoom = el('div', 'zoom');
    for (const [say, by, d] of [['Closer', 1, 'M12 6v12M6 12h12'], ['Further away', -1, 'M6 12h12']]) { const b = el('button', 'ib'); b.type = 'button'; b.title = say; b.setAttribute('aria-label', say); b.innerHTML = `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`; b.onclick = () => this.go(this.at, this.z + by, 220); zoom.append(b); }
    this.box.append(this.sky, this.top, zoom, el('small', '', '© OpenStreetMap')); this.el.append(this.box, this.list);
    let from = null; const box = this.box;
    box.addEventListener('pointerdown', (e) => { if (e.button || e.target.closest('button')) return; box.setPointerCapture(e.pointerId); from = [e.clientX, e.clientY]; cancelAnimationFrame(this.run); box.classList.add('held'); });
    box.addEventListener('pointermove', (e) => { if (!from) return; const k = this.k; this.at = [this.at[0] - (e.clientX - from[0]) / k, Math.min(0.99, Math.max(0.01, this.at[1] - (e.clientY - from[1]) / k))]; from = [e.clientX, e.clientY]; this.draw(); });
    for (const w of ['pointerup', 'pointercancel']) box.addEventListener(w, () => { from = null; box.classList.remove('held'); });
    box.addEventListener('wheel', (e) => { e.preventDefault(); const b = box.getBoundingClientRect(), p = [e.clientX - b.x - b.width / 2, e.clientY - b.y - b.height / 2], z = Math.min(18, Math.max(2, this.z - e.deltaY * 0.0035)), a = 1 / this.k, c = 1 / (256 * 2 ** z); cancelAnimationFrame(this.run); this.at = [this.at[0] + p[0] * (a - c), this.at[1] + p[1] * (a - c)]; this.z = z; this.draw(); }, { passive: false }); // what is under the pointer stays there
    new ResizeObserver(() => { if (this.fresh) this.whole(0); else this.draw(); }).observe(box);
  }
  get k() { return 256 * 2 ** this.z; }
  // o: { mid, places }. Once more with the same places: only a phone number was added.
  fill({ mid, places }) {
    const el = this.make, again = this.rows.length && this.rows.length === places.length; this.mid = mid; this.box.classList.remove('wait'); this.top.replaceChildren(); this.pins = [];
    const pin = (cls, lat, lon, text) => { const e = el(text ? 'button' : 'i', cls, text); this.top.append(e); const p = { e, at: world(lat, lon) }; this.pins.push(p); return p; };
    if (mid.me) this.me = pin('me', mid.lat, mid.lon);
    this.rows = places.map((p) => {
      const li = el('li', 'spot'), main = el('button', 'who'), say = el('span', 'say'), top = pin('pin', p.lat, p.lon, String(p.n)); main.type = top.e.type = 'button'; top.e.title = p.name; top.e.setAttribute('aria-label', p.name); if (places.length < 40) top.e.style.zIndex = 40 - p.n;
      say.append(el('b', '', p.name), el('small', '', [p.kind, p.street].filter(Boolean).join(', ')), ...(p.hours ? [el('small', /^Closed/.test(p.hours) ? 'shut' : '', /^\d/.test(p.hours) ? `Today ${p.hours}` : p.hours)] : [])); main.append(el('i', '', String(p.n)), say, el('time', '', p.far));
      const acts = el('div', 'acts'), act = (text, does, cls = '') => { const b = el('button', cls, text); b.type = 'button'; b.onclick = () => does(b); acts.append(b); };
      if (p.phone) act(p.phone, (b) => { app.send('copy', { id: this.id, n: p.n }); b.textContent = 'Copied'; setTimeout(() => { b.textContent = p.phone; }, 1400); }, 'tel'); act('Google Maps', () => app.send('spot', { id: this.id, n: p.n })); if (p.site) act('Website', () => app.send('spot', { id: this.id, n: p.n, site: true }));
      main.onclick = () => this.pick(this.on === p.n ? 0 : p.n); top.e.onclick = () => this.pick(p.n, true); li.onpointerenter = () => this.light(p.n); li.onpointerleave = () => this.light(this.on); li.append(main, acts); li.classList.toggle('has', !!p.phone); return { ...p, li, pin: top.e, at: top.at };
    });
    this.list.replaceChildren(...this.rows.map((r) => r.li)); if (again) { this.pick(this.on, false, true); return this.draw(); }
    things = things.filter((t) => t.map !== this); for (const r of this.rows) things.push({ name: r.name, part, row: r.li, map: this, on: () => this.pick(r.n) });
    this.fresh = true; this.whole(0); $('scroll').scrollTo({ top: Math.max(0, this.el.offsetTop - 4) }); // the map and the first places are what you see
  }
  // Everything in sight: the places, and you.
  whole(ms = 320) {
    const w = this.box.clientWidth, h = this.box.clientHeight, p = this.pins.map((x) => x.at); if (!w || !this.mid) return; if (p.length < 2) return this.go(world(this.mid.lat, this.mid.lon), 15, ms);
    const x = p.map((q) => q[0]), y = p.map((q) => q[1]), a = [Math.min(...x), Math.max(...x)], b = [Math.min(...y), Math.max(...y)], z = Math.log2(Math.min((w - 70) / Math.max(1e-9, a[1] - a[0]), (h - 70) / Math.max(1e-9, b[1] - b[0])) / 256);
    this.go([(a[0] + a[1]) / 2, (b[0] + b[1]) / 2], Math.min(16, z), ms);
  }
  light(n) { for (const r of this.rows) { r.li.classList.toggle('hot', r.n === n); r.pin.classList.toggle('hot', r.n === n); } }
  pick(n, show, still) { this.on = n; this.light(n); for (const r of this.rows) r.li.classList.toggle('open', r.n === n); const r = this.rows.find((x) => x.n === n); if (r && !still) { this.fresh = false; this.go(r.at, Math.max(this.z, 15), 360); if (show) r.li.scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' }); } }
  go(at, z, ms) {
    cancelAnimationFrame(this.run); z = Math.min(18, Math.max(2, z)); const a = [...this.at], z0 = this.z, t0 = performance.now(); if (!ms || calm.matches) { this.at = [...at]; this.z = z; return this.draw(); }
    const step_ = () => { const t = Math.min(1, (performance.now() - t0) / ms), e = 1 - (1 - t) ** 3; this.z = z0 + (z - z0) * e; this.at = [a[0] + (at[0] - a[0]) * e, a[1] + (at[1] - a[1]) * e]; this.draw(); if (t < 1) this.run = requestAnimationFrame(step_); }; step_();
  }
  draw() {
    const w = this.box.clientWidth, h = this.box.clientHeight, k = this.k, [cx, cy] = this.at; if (!w) return;
    const L = Math.max(1, Math.min(19, Math.round(this.z + (devicePixelRatio >= 1.5 ? 0.4 : 0)))), n = 2 ** L, need = new Set(), far = (v, side, half) => Math.floor((v + (side * half) / k) * n);
    for (let y = Math.max(0, far(cy, -1, h / 2)); y <= Math.min(n - 1, far(cy, 1, h / 2)); y++) for (let x = far(cx, -1, w / 2); x <= far(cx, 1, w / 2); x++) { const key = `${L}/${((x % n) + n) % n}/${y}`; need.add(key); if (!this.pieces.has(key)) { const img = this.make('img'); img.alt = ''; img.draggable = false; this.pieces.set(key, { img, L, x, y, ok: false }); this.sky.append(img); app.send('tile', { z: L, x: ((x % n) + n) % n, y }); } else this.pieces.get(key).x = x; }
    const all = [...need].every((key) => this.pieces.get(key).ok);
    for (const [key, p] of this.pieces) { if (!need.has(key) && (all || !p.ok)) { p.img.remove(); this.pieces.delete(key); continue; } const m = 2 ** p.L, s = k / m; p.img.style.zIndex = p.L === L ? 1 : 0; p.img.style.width = p.img.style.height = `${(s + 0.6).toFixed(2)}px`; p.img.style.transform = `translate(${((p.x / m - cx) * k + w / 2).toFixed(2)}px, ${((p.y / m - cy) * k + h / 2).toFixed(2)}px)`; }
    for (const p of this.pins) p.e.style.transform = `translate(${((p.at[0] - cx) * k + w / 2).toFixed(1)}px, ${((p.at[1] - cy) * k + h / 2).toFixed(1)}px)`;
    if (this.me && this.mid.within) this.me.e.style.setProperty('--within', `${Math.min(300, (this.mid.within * 2 * k) / (40075016 * Math.cos((this.mid.lat * Math.PI) / 180))).toFixed(0)}px`);
  }
  tile({ key, data }) { const p = this.pieces.get(key); if (!p || p.ok) return; p.img.onload = () => { p.ok = true; p.img.classList.add('in_'); this.draw(); }; p.img.src = data; }
}
app.on('tile', (t) => { for (const m of maps.values()) m.tile(t); });
