// The windows: the blob, its panel, its menu, what it says, its stairs, and the sheet for picking a part of the screen. All of them are see-through and without a frame; what
// looks round is drawn by the page. Windows still thinks they are square, so each is told its real shape: a click next to
// the blob goes to whatever is under it.
const { BrowserWindow, screen } = require('electron');
const path = require('path');
const places = require('./places');
const moves = require('./moves');

const BLOB = { s: 46, m: 60, l: 76 }; // how big the blob is drawn
const PANEL = { m: { width: 372, height: 600 }, l: { width: 460, height: 780 } };
const AIR = 34; // room round the panel for its shadow (panel.css, --air)
const MENU_AIR = 26;

const TESTING = !!process.env.BLOB_SCENE;
function make(page, options, web) {
  const w = new BrowserWindow({
    show: false, frame: false, transparent: true, hasShadow: false, resizable: false, maximizable: false, minimizable: false, fullscreenable: false, skipTaskbar: true, alwaysOnTop: true, title: 'Blob', ...options,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, spellcheck: false, ...web },
  });
  w.setAlwaysOnTop(true, 'screen-saver');
  w.webContents.on('will-navigate', (e) => e.preventDefault()); // these windows never go anywhere
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  w.ready = new Promise((done) => { w.isReady = done; });
  w.tell = (what, data) => { if (!w.isDestroyed()) w.webContents.send('blob:' + what, data); };
  w.loadFile(path.join(__dirname, 'ui', page));
  return w;
}

// --- The line around your screen while it uses it ---------------------------------------------------------
class Frame {
  show(display, color, dark) {
    if (!this.win || this.win.isDestroyed()) { this.win = make('frame.html', { focusable: false }); this.win.setIgnoreMouseEvents(true); }
    const w = this.win; this.on = true; w.ready.then(() => { if (!this.on || w.isDestroyed()) return; w.setBounds(display.bounds); w.showInactive(); w.tell('frame', { on: true, color, dark }); });
  }
  hide() { const w = this.win; this.on = false; if (!w || w.isDestroyed()) return; w.tell('frame', { on: false, color: '', dark: false }); setTimeout(() => { if (!this.on && !w.isDestroyed()) { w.destroy(); this.win = null; } }, 220); }
}

// --- His own mouse pointer (second.js) -------------------------------------------------------------------------
// It floats beside yours, goes to what he presses, and comes back. A window of 80 dots that you click right through, there only while he works.
const POINTER = 80, BESIDE = { x: 24, y: 22 };
class Pointer {
  show() {
    if (!this.win || this.win.isDestroyed()) { this.win = make('pointer.html', { width: POINTER, height: POINTER, focusable: false }); this.win.setIgnoreMouseEvents(true); }
    const w = this.win, m = this.beside(); this.on = true; this.at = m; this.stay = 0; this.trip = null; this.t = Date.now(); clearTimeout(this.end); clearInterval(this.beat);
    w.ready.then(() => { if (!this.on || w.isDestroyed()) return; this.put(); w.showInactive(); w.tell('pointer', { on: true }); clearInterval(this.beat); this.beat = setInterval(() => this.move(), 16); });
  }
  beside() { const c = screen.getCursorScreenPoint(); return { x: c.x + BESIDE.x, y: c.y + BESIDE.y }; }
  put() { const x = Math.round(this.at.x - POINTER / 2), y = Math.round(this.at.y - POINTER / 2); if (this.win.isDestroyed() || (x === this.x && y === this.y)) return; this.x = x; this.y = y; this.win.setBounds({ x, y, width: POINTER, height: POINTER }); }
  move() {
    const now = Date.now(), dt = Math.min(0.05, (now - this.t) / 1000), g = this.trip; this.t = now;
    if (g) { const p = Math.min(1, (now - g.t0) / g.ms), e = p < 0.5 ? 4 * p * p * p : 1 - (2 - 2 * p) ** 3 / 2, up = Math.sin(Math.PI * e) * Math.min(46, g.far * 0.1); this.at = { x: g.from.x + (g.to.x - g.from.x) * e, y: g.from.y + (g.to.y - g.from.y) * e - up }; if (p === 1) { this.trip = null; this.stay = now + 900; g.there(); } }
    else if (now > this.stay) { const m = this.beside(), k = 1 - Math.exp(-dt * 11); this.at = { x: this.at.x + (m.x - this.at.x) * k, y: this.at.y + (m.y - this.at.y) * k }; } // back beside yours, a little behind it
    this.put();
  }
  // To a place in real dots of the screen. Gives a promise that he is there.
  to(x, y) { if (!this.on) return Promise.resolve(); if (this.trip) this.trip.there(); const p = screen.screenToDipPoint({ x, y }), from = { ...this.at }, far = Math.hypot(p.x - from.x, p.y - from.y); return new Promise((there) => { this.trip = { from, to: p, far, t0: Date.now(), ms: Math.min(520, 200 + far * 0.35), there }; setTimeout(there, 700); }); }
  press() { if (this.on && !this.win.isDestroyed()) { this.stay = Math.max(this.stay, Date.now() + (this.stay > Date.now() ? 600 : 0)); this.win.tell('pointer', { press: true }); } }
  hide() { const w = this.win; this.on = false; if (this.trip) this.trip.there(); this.trip = null; if (!w || w.isDestroyed()) return; w.tell('pointer', { on: false }); this.end = setTimeout(() => { clearInterval(this.beat); if (!w.isDestroyed()) w.destroy(); this.win = null; }, 220); }
}

// --- What it draws on your screen, over the real thing (point.js) --------------------------------------------
class Ink {
  // pic: the picture Claude looked at. seen: which screen that is, so that the drawing can follow the page (ui/ink.js)
  draw(display, shape, color, quiet, pic, seen) {
    if (this.win && !this.win.isDestroyed() && this.on && this.on !== display.id) this.wipe(true); this.on = display.id; clearTimeout(this.end); const over = this.going; this.going = false;
    if (!this.win || this.win.isDestroyed()) { this.win = make('ink.html', { focusable: false }); this.win.setIgnoreMouseEvents(true); }
    const w = this.win; w.ready.then(() => { if (!this.on || w.isDestroyed()) return; if (over) w.tell('wipe'); w.setBounds(display.bounds); w.showInactive(); w.tell('ink', { shape, color, quiet, data: pic, source: seen }); });
  }
  wipe(now) { const w = this.win; if (!this.on) return; this.on = 0; if (!w || w.isDestroyed()) return; const go = () => { if (!w.isDestroyed()) w.destroy(); if (this.win === w) this.win = null; }; clearTimeout(this.end); if (now) return go(); this.going = true; w.tell('gone'); this.end = setTimeout(go, 200); }
}

// --- The blob --------------------------------------------------------------------------------------
class Float {
  constructor(size, at) {
    this.at = at || null;
    this.size(size, true);
    this.win = make('float.html', { ...this.bounds(), focusable: false }, { autoplayPolicy: 'no-user-gesture-required' }); // it may speak without being clicked first
    this.shape();
  }
  get host() { return this.d; }
  get r() { return this.d / 2; }
  size(name, first) { this.d = BLOB[name] || BLOB.m; this.w = Math.round(this.d * 1.7); if (!first) { this.place(this.at); this.shape(); } }
  shape() { this.win.setShape(places.round(this.w, this.d * 0.78)); }
  area(p = this.at) { return (p ? screen.getDisplayNearestPoint({ x: Math.round(p.x), y: Math.round(p.y) }) : screen.getPrimaryDisplay()).workArea; }
  get side() { const a = this.area(), far = places.EDGE + this.r + 2; return this.at.x - a.x < far ? -1 : a.x + a.width - this.at.x < far ? 1 : 0; } // against which edge
  get display() { return screen.getDisplayNearestPoint(this.at); }
  home() { const a = screen.getPrimaryDisplay().workArea; return places.inside({ x: a.x + a.width, y: a.y + a.height }, this.r, a); }
  bounds() { this.at = this.at ? places.inside(this.at, this.r, this.area()) : this.home(); return this.box(this.at); }
  box(p) { return { x: Math.round(p.x - this.w / 2), y: Math.round(p.y - this.w / 2), width: this.w, height: this.w }; }
  move(p) { this.at = p; if (!this.win.isDestroyed()) this.win.setBounds(this.box(p)); if (this.moved) this.moved(); }
  // Above its own panel and menu. Never while it is hidden: Windows would show the window again without the app knowing, and there
  // it stands, a picture that can't be pulled or clicked.
  top() { if (!this.win.isDestroyed() && this.win.isVisible()) this.win.moveTop(); }
  get going() { return this.walks && this.to ? this.to : this.at; } // where it will be in a moment
  place(p) { this.at = p; this.move(p ? places.inside(p, this.r, this.area(p)) : this.home()); }
  // A trip (moves.js): where it is sixty times a second, and a splat each time it lands on something.
  travel(trip, asked = false, to = null) {
    this.halt(); clearInterval(this.glide); this.landing = null; this.to = to;
    return new Promise((done) => {
      const t0 = Date.now(); let hit = 0;
      this.walks = done; this.asked = asked;
      this.glide = setInterval(() => {
        const ms = Date.now() - t0, p = trip.at(ms);
        this.move({ x: p.x, y: p.y });
        while (hit < trip.hits.length && ms >= trip.hits[hit].at) { const h = trip.hits[hit++]; this.win.tell('does', { what: 'splat', how: h.how, turn: h.turn }); }
        if (ms >= trip.long) { this.halt(); this.win.tell('does', { what: 'arrive' }); } else this.win.tell('pull', { x: p.vx / this.d, y: p.vy / this.d, turn: p.turn });
      }, 16);
    });
  }
  // A stroll, by itself. Where you asked it to go: down the stairs, which come up under it.
  walk(to) { return Math.hypot(to.x - this.at.x, to.y - this.at.y) < 3 ? Promise.resolve() : this.travel(moves.amble({ ...this.at }, to), false, to); }
  async flop(to, color) {
    const trip = moves.flop({ ...this.at }, to, this.r, this.area(to)), stairs = trip.treads.length ? await steps(trip.treads, color) : null;
    await this.travel(trip, true, to);
    if (stairs) setTimeout(() => { if (!stairs.isDestroyed()) stairs.destroy(); }, 700);
  }
  halt() { if (!this.walks) return; clearInterval(this.glide); const done = this.walks; this.walks = null; this.at = { x: Math.round(this.at.x), y: Math.round(this.at.y) }; this.win.tell('pull', { x: 0, y: 0, turn: 0 }); done(); }
  // Let go: it glides to where it lands, like something with a little weight.
  land(vx, vy, to = places.landing(this.at, this.r, this.area(), vx, vy)) {
    this.halt(); clearInterval(this.glide); this.landing = to; // where it is flying to
    return new Promise((done) => {
      let { x, y } = this.at, t = Date.now(); const stop = Date.now() + 900;
      this.glide = setInterval(() => {
        const now = Date.now(), dt = Math.min(0.04, (now - t) / 1000); t = now;
        for (let left = dt; left > 0; left -= 0.004) { const h = Math.min(left, 0.004); vx += ((to.x - x) * 210 - vx * 24) * h; vy += ((to.y - y) * 210 - vy * 24) * h; x += vx * h; y += vy * h; }
        const there = Math.hypot(to.x - x, to.y - y) < 0.6 && Math.hypot(vx, vy) < 8;
        if (there || now > stop) { clearInterval(this.glide); this.landing = null; this.move(to); done(); } else { this.move({ x, y }); this.win.tell('pull', { x: vx / this.d, y: vy / this.d }); }
      }, 8);
    });
  }
}

// --- The panel --------------------------------------------------------------------------------------
class Panel {
  constructor(float) { this.float = float; this.win = null; this.open = false; }
  need() {
    if (this.win && !this.win.isDestroyed()) return this.win;
    this.win = make('panel.html', { width: 400, height: 400 });
    this.win.webContents.on('render-process-gone', () => this.destroy()); // the next click makes a new one
    this.win.on('focus', () => this.float.top()); // the blob stays on top of its own panel
    return this.win;
  }
  // Where it goes, worked out from where the blob is.
  spot(size) {
    const p = this.spot_ = places.panel(this.float.at, this.float.r, PANEL[size] || PANEL.m, this.float.area());
    return { max: p.max, width: p.width, grow: p.grow, origin: { x: this.float.at.x - p.x, y: p.grow === 'up' ? '100%' : '0%' } };
  }
  place() { const p = this.spot_; this.win.setBounds({ x: p.x - AIR, y: p.y - AIR, width: p.width + AIR * 2, height: p.max + AIR * 2 }); this.shape(this.tall || p.max); }
  // Only the card and its shadow catch the mouse; the empty rest of the window lets it through.
  shape(tall) {
    const p = this.spot_, was = this.tall || 0; this.tall = tall;
    if (!p || !this.win || this.win.isDestroyed()) return;
    const cut = (h) => { if (this.win && !this.win.isDestroyed()) this.win.setShape([{ x: 0, y: this.spot_.grow === 'up' ? Math.max(0, this.spot_.max - h) : 0, width: this.spot_.width + AIR * 2, height: Math.min(this.spot_.max, h) + AIR * 2 }]); };
    clearTimeout(this.later);
    if (tall >= was || !this.open) cut(tall); else this.later = setTimeout(() => cut(tall), 270); // smaller: once it has shrunk
  }
  destroy() { clearTimeout(this.later); if (this.win && !this.win.isDestroyed()) this.win.destroy(); this.win = null; this.open = false; this.tall = 0; }
}

// --- The menu ----------------------------------------------------------------------------------------
// It opens beside the blob when your pointer rests on it (without taking the keyboard from what you are doing), or at the
// pointer for the icon near the clock. The window is kept for a few minutes, so that the next time it is there at once.
const MENU = 232;
class Menu {
  constructor(float) { this.float = float; this.win = null; this.open = false; this.turn = 0; }
  need() {
    if (this.win && !this.win.isDestroyed()) return this.win;
    const w = this.win = make('menu.html', { width: 300, height: 300 });
    w.on('blur', () => this.close());
    return w;
  }
  async show(items, { at, dark, hover = false }) {
    const mine = ++this.turn, w = this.need();
    await w.ready;
    if (mine !== this.turn || w.isDestroyed()) return;
    const height = items.reduce((h, i) => h + (i ? (i.mates ? 38 + (i.mates.length > 3 ? 106 : 40 * i.mates.length) : 32) : 9), 10), b = this.float.at, area = this.float.area();
    let p, ox, oy;
    if (at) { p = places.menu(at, { width: MENU, height }, screen.getDisplayNearestPoint(at).workArea); ox = p.x < at.x ? '100%' : '0%'; oy = p.y < at.y ? '100%' : '0%'; } else {
      p = places.panel(b, this.float.r, { width: MENU, height }, area); ox = `${b.x - p.x}px`; oy = p.grow === 'up' ? '100%' : '0%';
      if (p.grow === 'up') items = items.slice().reverse(); // what you need most is nearest to the blob
    }
    Object.assign(this, { open: true, hover, box: { x: p.x, y: p.y, width: MENU, height }, away: 0 });
    w.setBounds({ x: p.x - MENU_AIR, y: p.y - MENU_AIR, width: MENU + MENU_AIR * 2, height: height + MENU_AIR * 2 });
    if (hover) w.showInactive(); else { w.show(); w.focus(); }
    w.moveTop(); if (!at) this.float.top();
    w.tell('show', { items, dark, ox, oy });
  }
  // The pointer has left the blob and its menu for a moment: it closes by itself.
  watch(c) {
    if (!this.open || !this.hover) return;
    const b = this.box, near = 16, on = Math.hypot(c.x - this.float.at.x, c.y - this.float.at.y) < this.float.r + 10 || (c.x > b.x - near && c.x < b.x + b.width + near && c.y > b.y - near && c.y < b.y + b.height + near);
    if (on) this.away = 0; else if (!this.away) this.away = Date.now(); else if (Date.now() - this.away > 260) this.close();
  }
  close() {
    this.turn++; // one that was about to open doesn't
    const w = this.win;
    if (!this.open) return;
    this.open = false;
    if (!w || w.isDestroyed()) return;
    w.tell('leave'); setTimeout(() => { if (!this.open && !w.isDestroyed()) w.hide(); }, 110); // closed twice it must still go, or it would catch clicks unseen
  }
  destroy() { if (this.win && !this.win.isDestroyed()) this.win.destroy(); this.win = null; this.open = false; }
}

// --- What it says ------------------------------------------------------------------------------------------
// The last few things you said to each other, in small bubbles beside the blob: no window round them. Only the bubbles themselves
// catch the mouse, so you can select and copy what they say; next to them every click goes through. It goes away by itself when
// you have had the time to read it.
const WORDS = { width: 350, height: 340 };
class Words {
  constructor(float) { this.float = float; this.win = null; this.turn = 0; this.open = false; }
  // lines: [{ id, who: 'you' | 'blob' | 'note', text }]. for_: how long it stays, in ms; without it, until it is told.
  // off: the place on the screen it is explaining. The words go to the other side of it.
  async show(lines, { dark, for_ = 0, off = null }) {
    const mine = ++this.turn; clearTimeout(this.timer); this.for_ = for_; this.until = 0;
    if (!this.win || this.win.isDestroyed()) { this.win = make('say.html', { ...WORDS, focusable: false }); this.win.setIgnoreMouseEvents(true); this.box = null; this.spots = []; this.over = false; }
    const w = this.win; await w.ready;
    if (mine !== this.turn || w.isDestroyed()) return;
    const { right, down, ...box } = places.words(this.float.at, this.float.r, WORDS, this.float.area(), off);
    if (!this.box || Object.keys(box).some((k) => box[k] !== this.box[k])) { this.box = box; w.setBounds(box); }
    if (!this.open) { this.open = true; w.showInactive(); w.moveTop(); }
    w.tell('show', { lines, dark, right, down });
    if (for_) this.until = Date.now() + for_;
  }
  say(text, { dark, ms }) { return this.show([{ id: 'say' + this.turn, who: 'blob', text }], { dark, for_: ms || 1900 + text.length * 55 }); }
  has(list) { if (Array.isArray(list)) this.spots = list.slice(0, 8).filter((s) => s && [s.x, s.y, s.w, s.h].every(Number.isFinite)); }
  // Called a few times a second. Your pointer on the words keeps them there, and makes them something you can select.
  watch(c) {
    const on = !!(this.open && this.box && (this.spots || []).some((s) => c.x >= this.box.x + s.x && c.x < this.box.x + s.x + s.w && c.y >= this.box.y + s.y && c.y < this.box.y + s.y + s.h));
    if (this.win && !this.win.isDestroyed() && on !== !!this.over) { this.over = on; this.win.setIgnoreMouseEvents(!on); this.win.tell('over', on); }
    if (!this.open || !this.until) return;
    const b = this.box; if (c.x > b.x && c.x < b.x + b.width && c.y > b.y && c.y < b.y + b.height) this.until = Math.max(this.until, Date.now() + 2500);
    if (Date.now() > this.until) this.close();
  }
  close() {
    this.turn++; if (!this.open) return;
    const w = this.win; this.open = false; clearTimeout(this.timer); if (!w || w.isDestroyed()) return;
    this.over = false; this.spots = []; w.setIgnoreMouseEvents(true); w.tell('leave'); setTimeout(() => { if (!this.open && !w.isDestroyed()) w.hide(); }, 170);
    this.timer = setTimeout(() => { if (!this.open) this.destroy(); }, 60000); // its memory comes back too
  }
  destroy() { if (this.win && !this.win.isDestroyed()) this.win.destroy(); this.win = null; this.open = false; }
}

// --- The stairs ---------------------------------------------------------------------------------------------
// A sheet that lets every click through, just as big as the stairs. Each step is there for the moment it lands on it.
async function steps(treads, color) {
  const air = 30, x0 = Math.floor(Math.min(...treads.map((t) => t.x - t.w / 2)) - air), y0 = Math.floor(Math.min(...treads.map((t) => t.y)) - air);
  const w = make('steps.html', { x: x0, y: y0, width: Math.ceil(Math.max(...treads.map((t) => t.x + t.w / 2)) + air - x0), height: Math.ceil(Math.max(...treads.map((t) => t.y)) + air + 10 - y0), focusable: false });
  w.setIgnoreMouseEvents(true);
  await Promise.race([w.ready, new Promise((r) => setTimeout(r, 900))]);
  if (!w.isDestroyed()) { w.showInactive(); w.tell('show', { treads: treads.map((t) => ({ x: t.x - x0, y: t.y - y0, w: t.w, at: t.at })), color }); }
  return w;
}

// --- The whiteboard -------------------------------------------------------------------------------------------
// A sheet for what is easier to see than to say. It and the blob are a pair: move the one and the other comes along.
class Board {
  constructor(float) { this.float = float; this.win = null; this.open = false; this.mine = 0; this.tall = 200; this.avoid = []; this.pos = null; this.held = null; float.moved = () => { if (this.open && !this.held) this.place(); }; }
  // avoid: what must stay in sight, as boxes on the screen (the panel, the line of a page it explains).
  async show({ dark, mine, avoid = [], focus }) {
    if (!this.win || this.win.isDestroyed()) { this.win = make('board.html', { width: 400, height: 300 }); this.win.webContents.on('render-process-gone', () => this.destroy()); }
    const w = this.win, was = this.open; this.open = true; this.avoid = avoid; await w.ready; if (w.isDestroyed() || !this.open) return;
    if (!was) this.spot = null; if (!this.held) this.place(!was);
    w.tell('look', { dark, mine, side: this.spot.side });
    if (!was) { if (focus) { w.show(); w.focus(); } else w.showInactive(); w.moveTop(); w.tell('enter'); }
  }
  card() { return { x: Math.round(this.pos.x), y: Math.round(this.pos.y), width: this.spot.width, height: Math.min(this.tall, this.spot.max) }; }
  place(now) {
    const p = this.float.going, side = this.spot && this.spot.side; this.spot = places.board(p, this.float.r, this.tall, this.avoid, this.float.area(p), side); if (side && side !== this.spot.side) this.win.tell('side', this.spot.side);
    this.go(this.spot, now);
  }
  put() { const { width, max } = this.spot, b = { x: Math.round(this.pos.x) - AIR, y: Math.round(this.pos.y) - AIR, width: width + AIR * 2, height: max + AIR * 2 }, key = Object.values(b).join(); if (key !== this.was_ && !this.win.isDestroyed()) { this.was_ = key; this.win.setBounds(b); } }
  // It comes after the blob like something with a little weight, and it never lags far behind.
  go(to, now) {
    this.want = { x: to.x, y: to.y }; if (now || !this.pos) { this.pos = { ...this.want }; clearInterval(this.run); this.run = null; this.put(); this.shape(this.tall, true); return; }
    if (this.run) return;
    this.run = setInterval(() => {
      const dx = this.want.x - this.pos.x, dy = this.want.y - this.pos.y; if (!this.open || !this.win || this.win.isDestroyed() || this.held) { clearInterval(this.run); this.run = null; return; }
      if (Math.abs(dx) + Math.abs(dy) < 1) { this.pos = { ...this.want }; clearInterval(this.run); this.run = null; } else { this.pos.x += dx * 0.22; this.pos.y += dy * 0.22; }
      this.put();
    }, 16);
  }
  // You take it by its title. The blob comes along, and stands beside it again when you let go.
  grab(c) { if (!this.open) return; this.float.halt(); clearInterval(this.float.glide); this.held = { x: c.x - this.pos.x, y: c.y - this.pos.y }; }
  drag(c) { if (!this.held) return; const x = c.x - this.held.x, y = c.y - this.held.y, dx = x - this.pos.x, dy = y - this.pos.y, { at, r } = this.float; this.pos = { x, y }; this.put(); const p = { x: at.x + dx, y: at.y + dy }; this.float.move(places.inside(p, r, this.float.area(c))); }
  async drop(c) {
    if (!this.held) return; const area = this.float.area(c), { width, max } = this.spot, h = Math.min(this.tall, max), E = places.EDGE, held = this.held; this.want = { x: Math.max(area.x + E, Math.min(this.pos.x, area.x + area.width - E - width)), y: Math.max(area.y + E, Math.min(this.pos.y, area.y + area.height - E - h)) };
    const card = { x: this.want.x, y: this.want.y, width, height: h }, p = places.besideBoard(card, this.float.at, this.float.r, area); this.avoid = []; this.spot.side = p.x < card.x ? 'right' : p.x > card.x + width ? 'left' : p.y < card.y ? 'under' : 'over'; this.win.tell('side', this.spot.side);
    const { x, y } = this.pos, t0 = Date.now(); clearInterval(this.run); this.run = null; const back = setInterval(() => { const t = Math.min(1, (Date.now() - t0) / 220), k = 1 - (1 - t) ** 3; if (this.held !== held || !this.win || this.win.isDestroyed()) return clearInterval(back); this.pos = { x: x + (card.x - x) * k, y: y + (card.y - y) * k }; this.put(); if (t === 1) clearInterval(back); }, 16);
    await this.float.land(0, 0, p); if (this.held === held) { this.held = null; this.place(); }
  }
  shape(h, again) { const was = this.tall; this.tall = h; if (!this.spot || !this.win || this.win.isDestroyed()) return; if (was !== h || again) this.win.setShape([{ x: 0, y: 0, width: this.spot.width + AIR * 2, height: Math.min(this.spot.max, h) + AIR * 2 }]); if (was !== h && this.open && !this.held) this.place(); }
  draw(rows) { this.win.tell('draw', rows); }
  // What is being said, as a line under the drawing, so that nothing lies over it. line: null takes it away.
  say(line) { if (this.win && !this.win.isDestroyed()) this.win.tell('said', line); }
  async picture() { const { width, height } = this.card(); return (await this.win.webContents.capturePage({ x: AIR, y: AIR, width, height })).toJPEG(88).toString('base64'); }
  close() { if (!this.open) return; this.open = false; this.held = null; const w = this.win; if (!w || w.isDestroyed()) return; w.tell('leave'); setTimeout(() => { if (!this.open && !w.isDestroyed()) w.hide(); }, 120); }
  destroy() { if (this.win && !this.win.isDestroyed()) this.win.destroy(); this.win = null; this.open = false; this.mine = 0; this.pos = null; this.was_ = ''; }
}

// --- A picture from the whiteboard, large -----------------------------------------------------------------
class Large {
  constructor() { this.win = null; this.open = false; }
  async show(display, p) { // p: { data, title, by, page, w, h, dark }
    if (!this.win || this.win.isDestroyed()) { this.win = make('large.html', { width: 600, height: 400 }); this.win.on('blur', () => { if (!TESTING) this.close(); }); }
    const w = this.win, a = display.workArea, foot = 56 + 10, k = Math.min((a.width * 0.86) / p.w, (a.height * 0.9 - foot) / p.h), width = Math.round(Math.max(420, p.w * k)) + 20 + 60, height = Math.round(Math.max(200, p.h * k)) + foot + 60; this.page = p.page; this.open = true; await w.ready; if (w.isDestroyed()) return;
    w.setBounds({ x: Math.round(a.x + (a.width - width) / 2), y: Math.round(a.y + (a.height - height) / 2), width, height }); w.tell('show', p); w.show(); w.focus();
  }
  close() { if (!this.open) return; this.open = false; const w = this.win; if (!w || w.isDestroyed()) return; w.tell('leave'); setTimeout(() => { if (!this.open && !w.isDestroyed()) w.destroy(); }, 130); } // it is seldom needed: gone, with its memory
}

// --- Setting up a new PC ------------------------------------------------------------------------------------
// A window like any other: it is in the taskbar, and your browser may go in front of it while you sign in.
class SetUp {
  constructor() { this.win = null; this.open = false; }
  async show(display, state) {
    if (!this.win || this.win.isDestroyed()) { this.win = make('setup.html', { width: 520, height: 500, skipTaskbar: false, minimizable: true, title: 'Set up Blob' }); this.win.setAlwaysOnTop(false); this.win.on('closed', () => { this.open = false; }); }
    const w = this.win, a = display.workArea, was = this.open; this.open = true; await w.ready; if (w.isDestroyed()) return; w.tell('setup', state);
    if (was) return w.focus(); w.setBounds({ x: Math.round(a.x + (a.width - 520) / 2), y: Math.round(a.y + (a.height - 500) / 2), width: 520, height: 500 }); w.show(); w.focus(); w.tell('open');
  }
  tell(state) { if (this.open && this.win && !this.win.isDestroyed()) this.win.tell('setup', state); }
  close() { if (!this.open) return; this.open = false; const w = this.win; if (!w || w.isDestroyed()) return; w.tell('leave'); setTimeout(() => { if (!this.open && !w.isDestroyed()) w.destroy(); }, 130); }
}

// --- Picking a part of the screen -------------------------------------------------------------------------
// A sheet over the whole screen that you draw a box on. It gives the box, or nothing when you press Esc.
// spot: you point at one place instead, and the ring that follows your pointer is as big as the blob.
function pick(display, spot) {
  return new Promise((done) => {
    const w = make('pick.html', { ...display.bounds, enableLargerThanScreen: true });
    let over = false;
    const end = (box) => { if (over) return; over = true; if (!w.isDestroyed()) w.destroy(); done(box); };
    w.picked = end; w.on('closed', () => end(null)); w.on('blur', () => end(null));
    pick.win = w;
    w.ready.then(() => { if (over || w.isDestroyed()) return; w.setBounds(display.bounds); if (spot) w.tell('spot', spot); w.show(); w.focus(); });
  });
}

module.exports = { Frame, Pointer, Ink, Float, Panel, Menu, Words, Board, Large, SetUp, pick, BLOB, PANEL, AIR };
