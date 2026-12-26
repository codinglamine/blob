// The blob on your screen: what it does when it is clicked, pulled, stroked, fed, spoken to, and while it thinks. It is also
// the ear and the mouth: the microphone is opened here, only while you talk (or while it listens for its name, if you turned
// that on), and its voice is played here, so that its mouth can move with it.
const host = document.getElementById('host');
let face = null, acts = null, idle = 0, now = {}, size = 0, mood = '';

// --- Under the pointer: a click, a pull, a stroke, or resting on it ---------------------------------
let press = null;
let touched = false, rested = 0, at = null, stroke = { way: 0, run: 0, turns: 0, t: 0 }, petted = 0;
// The pointer lies still on it for a moment: the menu. Not after a click or a stroke, until you have been away.
function still_here(e) { at = { x: e.screenX, y: e.screenY }; clearTimeout(rested); if (!touched) rested = setTimeout(() => { if (!press && !touched) app.send('rest'); }, 300); }
// To and fro over it: that is stroking. It takes three turns, so passing over it isn't enough.
function stroked(e) {
  const t = performance.now(), way = Math.sign(e.movementX);
  if (t - stroke.t > 450) stroke = { way: 0, run: 0, turns: 0, t };
  stroke.t = t;
  if (!way) return;
  if (way === stroke.way) stroke.run += Math.abs(e.movementX); else { if (stroke.run > 9) stroke.turns++; stroke.way = way; stroke.run = Math.abs(e.movementX); }
  if (stroke.turns >= 3 && t - petted > 320 && (mood === 'rest' || mood === 'say')) { petted = t; touched = true; clearTimeout(rested); face.pet(way); if (Math.random() < 0.4) acts.do('hearts'); app.send('petted'); }
}
host.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  touched = true; clearTimeout(rested);
  host.setPointerCapture(e.pointerId);
  press = { x: e.screenX, y: e.screenY, lx: e.screenX, ly: e.screenY, t: performance.now(), v: [0, 0], moving: false, way: 0, shakes: 0 };
  face.press();
});
host.addEventListener('pointermove', (e) => {
  if (!press) { if (!face) return; if (!at || Math.hypot(e.screenX - at.x, e.screenY - at.y) > 3) still_here(e); stroked(e); return; }
  if (!press.moving && Math.hypot(e.screenX - press.x, e.screenY - press.y) < 4) return;
  if (!press.moving) { press.moving = true; app.send('grab', { dx: e.screenX - press.x, dy: e.screenY - press.y }); }
  const t = performance.now(), dt = Math.max(4, t - press.t) / 1000, v = [(e.screenX - press.lx) / dt, (e.screenY - press.ly) / dt];
  press.v = [press.v[0] * 0.6 + v[0] * 0.4, press.v[1] * 0.6 + v[1] * 0.4];
  if (Math.abs(press.v[0]) > 500 && Math.sign(press.v[0]) !== press.way) { press.way = Math.sign(press.v[0]); press.shakes++; }
  Object.assign(press, { lx: e.screenX, ly: e.screenY, t });
  face.pull(v[0] / size, v[1] / size);
  app.send('drag');
});
const let_go = (e) => {
  if (!press) return;
  const p = press; press = null; if (e.type === 'pointercancel') app.send('lost', { moving: p.moving, ms: Math.round(performance.now() - p.t) });
  if (p.moving) { const late = performance.now() - p.t > 80; face.drop(); app.send('drop', { vx: late ? 0 : p.v[0], vy: late ? 0 : p.v[1] }); if (p.shakes > 4) { setTimeout(() => face.dizzy(), 260); setTimeout(() => app.send('dizzy'), 1300); } } else if (e.type === 'pointerup') app.send('click');
};
host.addEventListener('pointerup', let_go);
host.addEventListener('pointercancel', let_go);
host.addEventListener('pointerenter', (e) => { app.send('near'); still_here(e); if (face && !press && mood === 'rest') face.tap(Math.random() * 6.283, 0.06); });
host.addEventListener('pointerleave', () => { clearTimeout(rested); at = null; touched = false; });
window.addEventListener('contextmenu', (e) => { e.preventDefault(); touched = true; clearTimeout(rested); app.send('menu'); });

// --- Feeding it: a picture, a PDF, a text file or a piece of text dropped on it ----------------------
let over = 0;
const food = (e) => [...e.dataTransfer.types].some((t) => t === 'Files' || t === 'text/plain');
document.addEventListener('dragenter', (e) => { e.preventDefault(); if (food(e) && !over++) { face.mouth('yawn', 60000); face.hop(0.8); } });
document.addEventListener('dragleave', () => { over = Math.max(0, over - 1); if (!over) face.mouth('rest', 1); });
document.addEventListener('dragover', (e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; });
document.addEventListener('drop', async (e) => {
  e.preventDefault(); over = 0;
  const list = [...e.dataTransfer.files].slice(0, 4), text = e.dataTransfer.getData('text/plain');
  face.mouth('joy', 240); setTimeout(() => { face.press(); face.joy(0.7, 700); }, 200); // down it goes
  const fed = [];
  for (const f of list) if (f.size < 21 * 1024 * 1024) try { fed.push({ name: f.name, type: f.type, data: await new Promise((done, fail) => { const r = new FileReader(); r.onload = () => done(String(r.result).split(',')[1] || ''); r.onerror = fail; r.readAsDataURL(f); }) }); } catch {}
  if (!list.length && text.trim()) fed.push({ name: 'Text', type: 'text/plain', text: text.slice(0, 200000) });
  app.send('fed', { list: fed, tooBig: fed.length < list.length });
});

// --- Its mood ------------------------------------------------------------------------------------
function feel(next) {
  if (next === mood) return;
  face.think(next === 'think'); face.listen(next === 'hear');
  if (next === 'write') face.hop(0.6);
  mood = next;
}
// Left alone it blinks, now and then twice, and has a look round. Asleep, it breathes.
let seen = false, dozing = false, still = false; // it is looking at the pointer; the PC is locked, nobody sees it
app.on('still', (on) => { still = on; });
setInterval(() => {
  if (!face || press || still) return;
  if (now.asleep) { face.tap(Math.PI / 2, 0.03); if (idle++ % 4 === 0) acts.do('zzz'); return; }
  if (mood !== 'rest' || host.classList.contains('air')) return;
  if (++idle > 9 && !seen && Math.random() < 0.16) { idle = 0; acts.some(); return; } // about once a minute, a little act
  const what = Math.random();
  if (what < 0.38) face.blink(); else if (what < 0.46) { face.blink(); setTimeout(() => face.blink(), 260); }
  else if (seen) return;
  else if (what < 0.57) { const side = Math.random() < 0.5 ? -60 : 60; face.gaze(side, -14); setTimeout(() => { if (!seen) face.gaze(); }, 900); }
  else if (what < 0.62) { face.hop(0.7); face.mouth('near', 900); } // a little jump, for no reason
  else if (what < 0.66) { face.gaze(-40, -40); setTimeout(() => { if (!seen) face.gaze(40, -40); }, 700); setTimeout(() => { if (!seen) face.gaze(); }, 1400); face.mouth('hmm', 1500); } // it wonders about something
  else if (what < 0.69) face.mouth('near', 1300);
}, 2900);

// The same face, small, for the tray.
function icon(look) {
  const body = new Path2D(new Liquid(look.shape).path(24, 24, 22)), fill = blobFill(look), eyes = isDark(fill) ? '#ffffff' : '#0c0c0e';
  app.send('icon', [16, 20, 24, 32].map((size) => {
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = size; g.scale(size / 48, size / 48);
    g.fillStyle = fill; g.fill(body); g.fillStyle = eyes; for (const x of [16.6, 31.4]) { g.beginPath(); g.ellipse(x, 23.5, 3.8, 6, 0, 0, 7); g.fill(); }
    return { size, url: c.toDataURL() };
  }));
}

app.on('state', (s) => {
  const look = JSON.stringify(s.look);
  if (!face) { size = s.size; face = liveBlob(host, s.look, size); acts = blobActs(face); host.classList.add('in'); setTimeout(() => face.blink(), 900); } else if (look !== now.key || s.size !== size) { size = s.size; face.become(s.look, size); }
  if (look !== now.key) icon(s.look);
  now = { ...s, key: look };
  thinks(!!s.waits); face.dress(s.wear); host.classList.toggle('speaks', !!s.says);
  feel(s.mood);
  if (!!s.asleep !== dozing) { dozing = !!s.asleep; if (dozing && !still) { face.yawn(); setTimeout(() => face.sleep(dozing), 900); } else face.sleep(dozing); }
  face.more(!!s.more);
});
// It is on its way: how fast, and how far it has tumbled round. Its body hangs behind whichever way up it is.
app.on('pull', (v) => {
  if (!face || press) return;
  const a = ((v.turn || 0) * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), whole = (v.turn || 0) % 360 === 0;
  host.style.rotate = whole ? '' : `${v.turn}deg`; host.classList.toggle('air', !whole);
  if (v.x || v.y) face.pull(v.x * c + v.y * s, v.y * c - v.x * s, false);
});
app.on('gaze', (p) => { seen = !!p; if (!face) return; face.warm(p ? Math.max(0, 1 - Math.hypot(p.x, p.y) / 300) : 0); if (!press && ['rest', 'hear', 'say'].includes(mood)) face.gaze(p && p.x, p && p.y); });
let reading = 0;
const DOES = {
  joy: () => face.joy(),
  stars: () => acts.do('stars'), // you did it, or you said something nice
  act: (a) => acts.do(a.name),
  sorry: () => face.shake(),
  hop: () => { face.hop(1.2); setTimeout(() => face.blink(), 420); },
  word: () => { face.tap(Math.PI / 2 + (Math.random() - 0.5) * 2, 0.045); if (!out) face.talk(); }, // more of the answer came in
  hello: () => { face.joy(1.3, 1500); setTimeout(() => face.hop(0.9), 380); }, // you are back
  look: (at) => { face.gaze(at.x, at.y); setTimeout(() => face.blink(), 150); }, // where it is about to go
  splat: (h) => face.splat(Math.PI / 2 - (h.turn * Math.PI) / 180, h.how),
  teeter: (at) => { face.gaze(at.x, at.y); face.mouth('oh', 900); face.tap(0, 0.08); setTimeout(() => face.tap(Math.PI, 0.1), 130); setTimeout(() => face.tap(0, 0.1), 260); }, // at the top of the stairs
  flopped: () => { face.dizzy(); setTimeout(() => { face.joy(1, 1000); }, 1050); },
  point: (at) => { face.gaze(at.x * 9, at.y * 9); face.hop(0.8); setTimeout(() => face.tap(Math.atan2(at.y, at.x), 0.16), 260); setTimeout(() => face.tap(Math.atan2(at.y, at.x), 0.16), 620); }, // that one, there
  yawn: () => { face.yawn(); setTimeout(() => face.blink(), 900); }, // nobody called it for a while
  arrive: () => { face.tap(Math.PI / 2, 0.12); face.blink(); if (!seen) face.gaze(); },
  ring: () => { face.joy(1.7, 800); face.tap(0, 0.1); }, // time is up
  chime, fx: (d) => fx(d.name),
  fed: () => { face.mouth('sad', 1200); },
  type: (at) => { face.gaze(at.x, at.y); face.tap(Math.atan2(at.y, at.x), 0.03); clearTimeout(reading); reading = setTimeout(() => { if (!seen) face.gaze(); }, 1400); }, // you are typing: it reads along
  gulp: (at) => { face.tap(Math.atan2(at.y, at.x), 0.2); setTimeout(() => face.press(), 130); }, // it swallows your question
  peek: () => { face.wide(); face.blink(); }, // it looks at your screen
  land: (at) => { if (at.x) face.tap(at.x > 0 ? 0 : Math.PI, -0.14); },
  come: () => { host.classList.remove('in', 'out'); void host.offsetWidth; host.classList.add('in'); },
  leave: () => { host.classList.remove('in'); host.classList.add('out'); },
};
app.on('does', (d) => { if (face && DOES[d.what]) DOES[d.what](d); });

// --- Its voice --------------------------------------------------------------------------------------
// The sound comes in pieces of a quarter of a second; each is played right after the one before. How loud it is at every
// moment is written down with it, and that is how far its mouth opens.
const VOICE = 24000, BEAT = 960;
let out = null;
function play({ data: b64, id }) {
  if (!out) { const ctx = new AudioContext({ sampleRate: VOICE }), gain = ctx.createGain(); gain.connect(ctx.destination); out = { ctx, gain, next: 0, last: false, loud: [], past: [], cues: [], id: 0, clock: setInterval(beat, 33) }; }
  const raw = atob(b64), n = new Int16Array(raw.length >> 1); for (let i = 0; i < n.length; i++) n[i] = raw.charCodeAt(i * 2) | (raw.charCodeAt(i * 2 + 1) << 8);
  const piece = out.ctx.createBuffer(1, n.length, VOICE), c = piece.getChannelData(0), when = Math.max(out.ctx.currentTime + 0.05, out.next);
  for (let i = 0; i < n.length; i++) c[i] = n[i] / 32768;
  for (let i = 0; i < n.length; i += BEAT) { let sum = 0; const end = Math.min(n.length, i + BEAT); for (let k = i; k < end; k++) sum += c[k] * c[k]; out.loud.push([when + i / VOICE, Math.min(1, Math.sqrt(sum / (end - i)) * 5)]); }
  if (id && id !== out.id) { out.id = id; out.cues.push([when, id]); } // a new sentence begins here
  const src = out.ctx.createBufferSource(); src.buffer = piece; src.connect(out.gain); src.start(when); out.next = when + n.length / VOICE;
}
function beat() {
  const t = out.ctx.currentTime;
  while (out.cues.length && out.cues[0][0] <= t + 0.2) app.send('cue', out.cues.shift()[1]); // just before you hear it, what belongs to it is drawn
  while (out.loud.length > 1 && out.loud[1][0] <= t) out.loud.shift();
  const now = out.loud[0], on = now && now[0] <= t && t < out.next;
  out.past.push(on ? now[1] / 5 * (ducked ? LOW : 1) : 0); if (out.past.length > 10) out.past.shift(); // how loud it was in the last third of a second
  face.speak(on ? now[1] : 0); if (on && now[1] > 0.5 && Math.random() < 0.2) face.tap(Math.PI / 2 + Math.random() - 0.5, 0.04);
  if (out.last && t > out.next + 0.06) { silence(); app.send('spoken'); }
}
function silence() { if (!out) return; const { ctx, gain, clock } = out; out = null; clearInterval(clock); face.speak(null); gain.gain.setTargetAtTime(0, ctx.currentTime, 0.02); setTimeout(() => ctx.close(), 120); }
app.on('sound', (piece) => play(piece));
app.on('sound-end', () => { if (out) out.last = true; else app.send('spoken'); });
app.on('hush', () => { silence(); speechSynthesis.cancel(); });
// Without its own voice: the one Windows has.
app.on('speak', ({ text, lang, slow }) => {
  const all = speechSynthesis.getVoices(), u = new SpeechSynthesisUtterance(text);
  u.voice = all.find((v) => v.lang.startsWith(lang) && v.localService) || null; u.lang = lang === 'fr' ? 'fr-FR' : 'en-GB'; u.rate = slow ? 0.88 : 1.05;
  speechSynthesis.speak(u);
});
// Two soft notes: a timer is done.
function chime() {
  const ctx = new AudioContext(), t = ctx.currentTime + 0.05;
  [[0, 659], [0.17, 988], [0.9, 659], [1.07, 988]].forEach(([d, f]) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(0.16, t + d + 0.012); g.gain.exponentialRampToValueAtTime(0.0008, t + d + 0.75); o.connect(g).connect(ctx.destination); o.start(t + d); o.stop(t + d + 0.8); });
  setTimeout(() => ctx.close(), 2400);
}

// --- The microphone --------------------------------------------------------------------------------
// Sound comes in tenths of a second. It knows by itself when you have stopped: a second and a half of quiet after words.
const QUIET = 2500, NOTHING = 7000, AFTER = 15000, THINK = 25000, LONGEST = 120000; // AFTER: how long it waits for something more; THINK: the same, when it asked you something
const PAST = 80; // pieces it can go back to: what you said while it was still recognising its name
// How loud you are here. The microphone is not left to set its own volume: it turns the room up as soon as you are quiet, and then
// somebody soft in the background is as loud as you were, and lands in your question. So everything is made louder by one number, and
// only your own voice changes that number: it is kept, and a soft voice while you are quiet leaves it alone.
const GOAL = 0.1; let you = Number(localStorage.getItem('you')) || 0, guess = 0; // you: your voice as the microphone gives it; guess: as long as it hasn't heard you yet
const times = () => Math.min(40, Math.max(1, GOAL / Math.max(you || guess, 0.0025)));
function learn(m) { // you have finished: how loud was that?
  const l = (m.raws || []).sort((a, b) => a - b); m.raws = []; if (l.length < 8) return;
  let now = l[Math.floor(l.length * 0.7)]; now = Math.min(now, you ? you * 1.6 : 0.2); // a scream isn't you
  const k = !you ? 1 : now < you * 0.4 ? 0.1 : 0.4; // much softer than you: somebody else, or you are far away. That goes slowly
  you = you * (1 - k) + now * k; localStorage.setItem('you', String(you));
}
let mic = null, want = 'off', told = false; // off | talk | name | over (it is speaking, and you may cut in)
let patience = QUIET; // how long you may be silent before it thinks you are done; main.js sets it by what you said last
// It comes with every new word. New words are the best sign that you are still talking, however soft: then the last sound there was, was you.
app.on('patience', (ms) => { patience = ms; if (!mic) return; const t = mic.word = performance.now(); mic.spoke ||= t; mic.last = Math.max(mic.last, mic.any || 0); });
const usual = () => Math.max(GOAL, you * times()); // how loud you are most of the time, the way it is measured below
// Somebody speaks while it speaks: it lowers its voice at once, and is quiet for good when it was really you.
// Often it was itself. Its voice comes out of the speakers and back into the microphone, torn to pieces by what should take echoes
// away, and the speech model then makes up words for it ("You look at my"). Words can't tell the two apart, but this can: when it
// speaks softer, its echo gets softer too, and you don't. So only a voice that is still there after that is yours (m.trial, m.proved).
// And from every time it was wrong it learns how loud its echo is (leak: a share of its own voice), so that its voice doesn't go up and down.
const LOW = 0.15, SETTLE = 300, PROOF = 700; // how softly; ms until the room has got softer too; ms until it decides
let ducked = 0, leak = 0;
const echoes = () => (out && leak ? Math.min(0.03, Math.max(0, ...out.past) * leak * 1.6) : 0);
function duck(on) { clearTimeout(ducked); ducked = on ? setTimeout(() => duck(false), 2200) : 0; if (out) out.gain.gain.setTargetAtTime(on ? LOW : 1, out.ctx.currentTime, 0.04); if (on) face.wide(); }
app.on('duck', duck);
// Ten pieces a second should come in. None for five seconds: the microphone was pulled out, or the PC has slept. Or Windows never
// answered when it was asked for the microphone: ten seconds, then it asks again, and has twice as long.
let asked_ = 0;
setInterval(() => { if (want === 'off' || !mic) return; if (performance.now() - (mic.beat || mic.start) > (mic.beat ? 5000 : 10000 * 2 ** asked_)) { if (!mic.beat) asked_ = Math.min(3, asked_ + 1); reopen(mic); } }, 2500);
function reopen(m, alive) { if (mic !== m) return; const { short } = m; shut(m); mic = null; openMic(alive).then(() => { if (mic) mic.short = short; }); }
const MUTE = 600; let mute = MUTE; // pieces of exactly nothing, from a microphone that did work: a minute, and each time that it didn't help, longer

function b64(floats) { // the sound as whole numbers, packed as text
  const n = new Int16Array(floats.length);
  for (let i = 0; i < floats.length; i++) n[i] = Math.max(-1, Math.min(1, floats[i])) * 32767;
  const bytes = new Uint8Array(n.buffer); let s = '';
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(s);
}
function joined(list) { const out = new Float32Array(list.reduce((n, a) => n + a.length, 0)); let at = 0; for (const a of list) { out.set(a, at); at += a.length; } return out; }

let plain = false; // taking out what the PC plays gave no sound at all: then without it
async function openMic(alive) {
  if (mic) return;
  const mine = mic = { alive, fine: 0, start: performance.now(), spoke: 0, last: 0, levels: [], past: [], n: 0, bit: null, proved: -1e6 };
  try {
    // all: what this PC plays is taken out of what the microphone hears, whichever program it comes from: a video, music, somebody in a call.
    const how = { channelCount: 1, echoCancellation: plain ? true : { ideal: 'all' }, noiseSuppression: true, autoGainControl: false };
    mine.stream = await navigator.mediaDevices.getUserMedia({ audio: how });
    // Listening through Bluetooth earphones makes everything you hear on them sound like a phone call: use the PC's own microphone.
    if (/hands-free|bluetooth|airpods|buds/i.test(mine.stream.getAudioTracks()[0].label)) {
      const own = (await navigator.mediaDevices.enumerateDevices()).find((d) => d.kind === 'audioinput' && !['default', 'communications'].includes(d.deviceId) && !/hands-free|bluetooth|airpods|buds|headset/i.test(d.label));
      if (own) { mine.stream.getTracks().forEach((t) => t.stop()); mine.stream = await navigator.mediaDevices.getUserMedia({ audio: { ...how, deviceId: { exact: own.deviceId } } }); }
    }
    if (mic !== mine) return shut(mine);
    mine.ctx = new AudioContext({ sampleRate: 16000 });
    await mine.ctx.audioWorklet.addModule('mic.js');
    if (mic !== mine) return shut(mine);
    const node = new AudioWorkletNode(mine.ctx, 'mic');
    node.port.onmessage = (e) => { if (mic === mine) heard(mine, e.data); };
    mine.ctx.createMediaStreamSource(mine.stream).connect(node);
    mine.start = mine.beat = performance.now(); told = false; asked_ = 0;
    mine.stream.getAudioTracks()[0].onended = () => reopen(mine); // pulled out, or another one took its place
    app.send('mic', { open: true, echo: String(mine.stream.getAudioTracks()[0].getSettings().echoCancellation) });
  } catch (err) {
    if (mic === mine) mic = null;
    shut(mine);
    if (want === 'name' || want === 'over') { setTimeout(() => { if (want !== 'off' && !mic) openMic(); }, 3000); if (told) return; told = true; } // in use, or gone: it tries again, and says so once
    app.send('mic', { error: err.name === 'NotAllowedError' ? 'Windows doesn’t let Blob use the microphone. Turn it on in Windows Settings, Privacy & security, Microphone.' : 'No microphone was found.' });
  }
}
function shut(m) { if (!m) return; if (m.stream) m.stream.getTracks().forEach((t) => t.stop()); if (m.ctx && m.ctx.state !== 'closed') m.ctx.close(); }

// How quiet the room is: the level it stays under a quarter of the time, over the last six seconds. So a fan or music in the
// background doesn't count as somebody talking. While you talk a tenth of the time: else your own voice would count as the room,
// and a soft "okay, okay" while you think as silence.
function floor(m, loud) { m.levels.push(loud); if (m.levels.length > 60) m.levels.shift(); return Math.max(0.0015, m.levels.slice().sort((a, b) => a - b)[Math.floor(m.levels.length * (want === 'talk' ? 0.1 : 0.25))]); }
function heard(m, piece) {
  m.beat = performance.now();
  let sum = 0; for (const v of piece) sum += v * v;
  // A microphone that works never gives exactly nothing, not even in a silent room. A second of that: open it again, the simple way. Once.
  if (sum) { m.alive = true; m.mute = 0; if (++m.fine > 300) mute = MUTE; }
  else if (!m.alive && !plain && (m.dead = (m.dead || 0) + 1) > 10) { plain = true; app.send('mic', { dead: true }); return reopen(m); }
  else if (m.alive && want === 'name' && (m.mute = (m.mute || 0) + 1) > mute) { mute = Math.min(mute * 3, 18000); return reopen(m, true); }
  const raw = Math.sqrt(sum / piece.length); if (!you && raw > 0.003) guess = Math.max(raw, guess * 0.997);
  const up = times(), loud = raw * up; if (up > 1) for (let i = 0; i < piece.length; i++) piece[i] *= up;
  const t = performance.now(), low = Math.min(0.03, floor(m, loud));
  // own: much softer than you may be somebody else, so that alone is no reason to go on waiting. But a scream doesn't put the bar out of
  // your reach (usual), and while it listens on after an answer you may sit a lot further away than you usually do (least).
  const own = want === 'talk' ? Math.max(Math.min(m.own || 0, usual() * 1.2) * 0.38, m.spoke ? 0 : m.least || 0) : 0, voice = loud > (want === 'over' ? Math.max(0.012, low * 3, echoes(), you ? GOAL * 0.35 : 0) : want === 'name' ? Math.max(0.005, Math.min(0.014, low) * 2) : Math.max(0.007, low * 2.2, own));
  if (loud > Math.max(0.007, low * 2.2)) m.any = t;
  if (voice && want === 'talk') { (m.raws ||= []).push(raw); const k = loud > m.own ? 0.1 : 0.02; m.own = m.own ? m.own * (1 - k) + loud * k : loud; } // it hardly goes down: else a video in the background would soon count as you
  if (voice) { m.last = t; m.run = (m.run || 0) + 1; } else m.run = 0;
  if (want === 'talk') {
    app.send('sound', b64(piece));
    const level = Math.min(1, Math.max(0, (loud - low) * 9));
    face.hear(level); app.send('level', level);
    if (m.run >= (m.named ? 3 : 2)) m.spoke = m.spoke || t; // the end of its name isn't a question yet
    // Done is: nothing loud for a while. Or, in a loud room, no new words for a while: a fan or a song may go on and on.
    // And something soft goes on? That may be you, further away: it waits a second longer, to see whether words come out of it.
    if (m.spoke ? t - Math.max(m.last, m.any || 0) > patience || t - (m.word || m.last) > patience + 1300 : t - m.start > (m.short === 'think' ? THINK : m.short ? AFTER : NOTHING)) app.send('quiet', { spoke: !!m.spoke });
    else if (t - m.start > LONGEST) app.send('quiet', { spoke: true });
  } else if (want === 'name' || want === 'over') { // only short bits with a voice in them go on, and only to the program on this PC
    const cut = want === 'over'; m.past.push(piece); m.n++; if (m.past.length > PAST) m.past.shift();
    if (cut) {
      leak *= 0.995; // the room changes, or you put on headphones: in a quarter of a minute it has half forgotten
      if (voice && out && !ducked) m.back = Math.max(m.back || 0, loud / Math.max(0.02, ...out.past));
      if ((m.run === 3 || (m.run > 12 && t - m.proved > 2000)) && !ducked) { duck(true); m.trial = { t, n: 0, from: Math.max(0, m.n - 8) }; if (!out) proven(m, t); }
      if (m.trial && voice && t - m.trial.t > SETTLE) m.trial.n++;
      if (m.trial && t - m.trial.t > PROOF) { if (m.trial.n >= 2) proven(m, t); else { leak = Math.min(1.5, Math.max(leak, m.back || 0)); m.trial = m.bit = null; duck(false); } m.back = 0; } // or it was itself
    }
    if (m.run >= 2 && !m.bit) m.bit = { from: Math.max(0, m.n - 5), t, looks: 0, top: 0 };
    if (m.bit) m.bit.top = Math.max(m.bit.top, loud); const soft = () => !!you && m.bit.top < GOAL * 0.35; // much softer than you: then it can only be your name for it, said from far away
    if (m.bit && !cut && m.bit.looks < LOOKS.length && t - m.bit.t > LOOKS[m.bit.looks]) { m.bit.looks++; app.send('bit', { data: b64(joined(since(m, m.bit.from))), from: m.bit.from, last: false, soft: soft() }); } // its name comes first: it need not wait for the end of what you say
    else if (m.bit && (t - m.last > 450 || t - m.bit.t > (cut ? 1100 : 2600))) {
      const { from } = m.bit, far = soft(), list = since(m, from), long = t - m.last <= 450; m.bit = null;
      if (list.length > 5) app.send('bit', { data: b64(joined(list)), from, soft: far, ...(cut ? { sure: !out || t - m.proved < 2500, began: m.began ?? from } : null) });
      if (long) m.bit = { from: Math.max(0, m.n - 12), t: t - 1200, looks: 3, top: 0 }; // still going on: the next bit begins a little earlier, so its name can't fall in between
    }
  }
}
// It is you. began: where you came in. What you say is taken from there, also when it comes in several bits.
function proven(m, t) { if (t - m.proved > 3000) m.began = m.trial.from; m.proved = t; m.trial = null; }
const LOOKS = [450, 700, 950, 1300, 1900]; // how long after somebody begins to speak it checks for its name
const since = (m, from) => m.past.slice(Math.max(0, m.past.length - (m.n - from)));
// off: closed. name: listening for "hey Blob". talk: everything you say. back: where in the past your words began; short:
// it only waits a moment, for something more after an answer.
app.on('ear', ({ to, back, spoke, short }) => {
  const was = want; want = to; if (was === 'talk' && mic) learn(mic);
  if (to === 'off') { shut(mic); mic = null; return; }
  if (!mic) { openMic().then(() => { if (mic) mic.short = short; }); return; }
  if (to === was) return;
  const t = performance.now(), talking = t - mic.last < 350;
  if (to === 'talk' && back !== undefined) for (const piece of since(mic, back)) app.send('sound', b64(piece));
  patience = QUIET;
  Object.assign(mic, { own: 0, least: short && !spoke ? usual() * 0.15 : 0, any: 0, word: 0, start: t, spoke: spoke ? t : 0, named: back !== undefined && !spoke, run: 0, bit: null, trial: null, proved: -1e6, began: null, back: 0, past: [], n: 0, short });
  if (spoke) mic.last = Math.max(mic.last, t - 700);
  // Do you go on talking after its name? Then it doesn't say "Yeah?".
  const m = mic; if (m.named && talking) setTimeout(() => { if (want === 'talk' && mic === m) app.send('mic', { open: true, talking: !!m.spoke || performance.now() - m.last < 300 }); }, 480); else app.send('mic', { open: true, talking });
});

app.send('ready');
