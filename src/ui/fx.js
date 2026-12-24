// Its small sounds: drops of water, soft and short. Made here with a few lines of sums, so there is no sound file.
// A drop is one clean tone that slides up while it dies away: that is what makes it sound wet.
function drop(ctx, to, at, { from = 420, up = 1.9, loud = 0.06, long = 0.13 } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.setValueAtTime(from, at); o.frequency.exponentialRampToValueAtTime(from * up, at + long * 0.6);
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(loud, at + 0.006); g.gain.exponentialRampToValueAtTime(0.0004, at + long);
  o.connect(g).connect(to); o.start(at); o.stop(at + long + 0.02);
}
const FX = {
  listen: (c, to, t) => { drop(c, to, t, { from: 440 }); drop(c, to, t + 0.075, { from: 620 }); }, // two up: go on, I'm listening
  sent: (c, to, t) => drop(c, to, t, { from: 560, up: 0.62, long: 0.15 }), // one down: got it
  pop: (c, to, t) => drop(c, to, t, { from: 700, up: 1.5, long: 0.09 }), // done
  oops: (c, to, t) => { drop(c, to, t, { from: 300, up: 0.8, long: 0.16 }); drop(c, to, t + 0.14, { from: 230, up: 0.8, long: 0.2 }); },
  // While it thinks: a few bubbles coming up, never the same twice, and quieter than the rest.
  bubbles: (c, to, t, n = Math.random) => { const notes = [294, 330, 392, 440, 494]; for (let i = 0, at = t; i < 2 + Math.round(n()); i++, at += 0.13 + n() * 0.09) drop(c, to, at, { from: notes[Math.floor(n() * notes.length)], up: 1.7, loud: 0.026 + n() * 0.012, long: 0.11 }); },
};
let fxOut = null, fxRest = 0, waits = 0, waited = 0;
function fx(name) {
  if (!FX[name]) return;
  if (!fxOut) fxOut = new AudioContext(); const c = fxOut;
  FX[name](c, c.destination, c.currentTime + 0.03);
  clearTimeout(fxRest); fxRest = setTimeout(() => { fxOut = null; c.close(); }, 8000); // nothing to play: it costs nothing
}
// The first bubbles after half a second, so that a quick answer has none; and slower when it takes long.
function thinks(on) {
  if (on === !!waits) return; clearTimeout(waits); waits = 0; if (!on) return; waited = 0;
  const next = () => { fx('bubbles'); waited++; waits = setTimeout(next, waited < 8 ? 1150 : 2300); }; waits = setTimeout(next, 550);
}
