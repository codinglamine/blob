// Pointing at things on your screen: a ring, a line under something, an arrow. Claude gives the places in dots of the picture it
// saw (in percent it is often wrong: it has to work those out in its head); ink.html draws them on a sheet of glass over the screen that you click right through.
//   {{ring X1 Y1 X2 Y2 | label}}   {{under X1 Y1 X2 Y2 | label}}   {{arrow X1 Y1 X2 Y2 | label}}   and the same for mark (a highlighter), tick and cross (right, wrong)
const N = '(\\d{1,4}(?:\\.\\d+)?)', INK = new RegExp(`\\{\\{\\s*(ring|under|arrow|mark|tick|cross)\\s+${[N, N, N, N].join('[\\s,]+')}\\s*(?:\\|\\s*([^{}]*?)\\s*)?\\}\\}`, 'i');
function inkOf(text) {
  const m = INK.exec(String(text || '')); if (!m) return null; let [a, b, c, d] = m.slice(2, 6).map(Number); const how = m[1].toLowerCase();
  if (how !== 'arrow') { if (a > c) [a, c] = [c, a]; if (b > d) [b, d] = [d, b]; }
  if (how !== 'arrow' && how !== 'under' && (c - a < 3 || d - b < 3)) return null; // round nothing
  return { how, at: [a, b, c, d], label: String(m[6] || '').replace(/[*_`]/g, '').slice(0, 48) };
}
// From the picture to a place on the sheet, which is as big as the screen. Nothing when it isn't in the picture. A ring keeps a little air round the thing, and is never too small to see.
function onSheet({ how, at: [a, b, c, d], label }, { width, height }, pic) {
  if (Math.max(a, c) > pic.width + 2 || Math.max(b, d) > pic.height + 2) return null; const x = (n) => (n / pic.width) * width, y = (n) => (n / pic.height) * height; if (how === 'arrow') return { how, label, x1: x(a), y1: y(b), x2: x(c), y2: y(d) };
  // raw: exactly what Claude gave. The page that draws looks for the real edge of the thing (ui/follow.js, snug).
  let [l, t, r, u] = [x(a), y(b), x(c), y(d)]; const raw = [l, t, r, u]; const grow = (from, to, least, air) => { const more = Math.max(air, (least - (to - from)) / 2); return [from - more, to + more]; };
  if (how === 'ring') { [l, r] = grow(l, r, 30, 7); [t, u] = grow(t, u, 26, 6); } l = Math.max(3, l); t = Math.max(3, t); r = Math.min(width - 3, r); u = Math.min(height - 3, u);
  return { how, label, raw, x1: l, y1: t, x2: Math.max(l + 8, r), y2: Math.max(t + (how === 'under' ? 0 : 8), u) };
}
// Where Blob goes to stand: at the end of the thing, where the arrow points, or beside the ring.
const spotOf = (s) => (s.how === 'arrow' ? { x: s.x2, y: s.y2 } : { x: s.x2, y: s.how === 'under' ? s.y2 : (s.y1 + s.y2) / 2 });

// A drawing is only right as long as what is under it stays where it is. Windows tells how long ago you last did something, in whole
// seconds, but not what. Moving the mouse changes nothing; so when you did something while the pointer stood still, that was a
// click, the wheel or a key, and then it may have changed. look() is asked a few times a second: true when that happened.
class Still {
  constructor({ idle, pointer, now = Date.now }) { Object.assign(this, { idle, pointer, now }); const p = pointer(); this.at = [p.x, p.y]; this.moved = this.began = now(); this.was = idle(); }
  look() {
    const t = this.now(), p = this.pointer(), n = this.idle(), was = this.was; this.was = n;
    if (p.x !== this.at[0] || p.y !== this.at[1]) { this.at = [p.x, p.y]; this.moved = t; return false; }
    if (n === 0) return t - this.moved > 1400 && t - this.began > 1400; // still zero, though the pointer has stood still for longer
    if (n === 1 && was === 0) { const last = t - 1000; return last - this.moved > 350 && last - this.began > 350; } // a second ago exactly, and that was after it stopped moving
    return false;
  }
}
module.exports = { inkOf, onSheet, spotOf, Still };
