// The character: a drop of liquid (liquid.js, from Ridge) with two eyes and a small smile, and its shadow on whatever
// is behind it. blobSvg: a still one, for Settings to pick from. liveBlob: the one that floats: it blinks,
// smiles at you, looks at the pointer, stretches when you pull it, ripples with your voice, thinks and is pleased. It draws
// only while something moves, and then rests: at rest it costs nothing.
const BLOB_R = 20.5; // on a 48 grid, round the middle
const EYES = [24, 22.6];
const DEEP = 2.2; // how thick it is
// A mouth is three numbers: how wide (to each side), how far its line hangs down (up when below zero), how far it is open.
const MOUTHS = { rest: [3, 2.5, 0], near: [3.7, 3.7, 0], joy: [3.7, 2.4, 3.4], oh: [1.3, -1.1, 3], yawn: [1.9, -1.6, 5], sad: [2.7, -2.4, 0], hmm: [1.8, 0.2, 0], sleep: [1.6, 1.2, 0] };
const mouthPath = ([wide, hang, open], x = 24, y = EYES[1] + 7.6) => `M${(x - wide).toFixed(2)} ${y}Q${x} ${(y + hang).toFixed(2)} ${(x + wide).toFixed(2)} ${y}Q${x} ${(y + hang + open).toFixed(2)} ${(x - wide).toFixed(2)} ${y}Z`;
const MORE = -0.72; // where the little drop hangs that says "there is an answer": up and to the right

const blobFill = (look) => (look.color === 'custom' ? look.custom : BLOB_COLORS[look.color]) || BLOB_COLORS.blue;
// What it can wear. Drawn round the drop at rest; the hat, the bow tie and the cups follow its edge when it is squeezed or
// pulled long. Two flat tones each, like the drop itself. behind: what goes round the back of it.
const WEAR = {
  beret: { at: 'top', draw: '<path class="w2" d="M8.600 9.800c.4-6.600 8.400-10.700 17-10 8.200.700 14.400 4.600 13.700 9.200-.4 2.700-4.400 3.200-10.200 2.700-7.400-.600-12.300 2-16.300 2.200-2.700.100-4.400-1.400-4.200-4.100Z"/><path class="w1" d="M8.700 8.900c.8-5.900 8.500-9.700 16.900-9.100 8.200.700 13.900 4.200 13.500 8.200-.4 2.400-4.300 2.800-10 2.300-7.500-.700-12.600 2-16.600 2.100-2.500.100-4-1.200-3.800-3.500Z"/><path class="wl" d="M24.400-.200c-.200-1.300.100-2.400.9-3.400"/>' },
  bow: { at: 'foot', draw: '<path class="w2" d="M24 42.300c-3.300-2.700-6.700-3.600-8.400-2.700-1.500.9-1.500 7.100 0 8 1.700.9 5.100 0 8.400-2.700 3.300 2.700 6.700 3.600 8.400 2.700 1.500-.9 1.500-7.100 0-8-1.700-.9-5.100 0-8.400 2.700Z"/><path class="w1" d="M24 41.400c-3.300-2.700-6.700-3.600-8.400-2.700-1.500.9-1.500 7.100 0 8 1.700.9 5.100 0 8.400-2.700 3.300 2.700 6.700 3.600 8.400 2.700 1.500-.9 1.500-7.100 0-8-1.700-.9-5.100 0-8.400 2.700Z"/><rect class="w3" x="21.700" y="40" width="4.600" height="5.400" rx="1.800"/>' },
  glasses: { at: 'face', draw: '<circle class="wl" cx="17.900" cy="21.900" r="6.100"/><circle class="wl" cx="30.100" cy="21.900" r="6.100"/><path class="wl" d="M23.200 20.300q.8-.7 1.600 0M11.900 20.900 8.300 19.500M36.100 20.900l3.600-1.400"/>' },
  phones: { at: 'sides', draw: '<path class="wb" d="M4.200 23C4.200 9 12.300 1.500 24 1.500S43.800 9 43.800 23"/><g class="left"><rect class="w2" x="-.600" y="17.600" width="7.600" height="13.400" rx="3.800"/><rect class="w1" x="-.600" y="16.800" width="7.600" height="13.200" rx="3.800"/></g><g class="right"><rect class="w2" x="41" y="17.600" width="7.600" height="13.400" rx="3.800"/><rect class="w1" x="41" y="16.800" width="7.600" height="13.200" rx="3.800"/></g>' },
  headset: { at: 'sides', draw: '' }, // the headphones with a microphone, for while you talk to each other
  cap: { at: 'top', draw: '<path class="wc2" d="M9.200 11.600C12 3.500 20.500-3 28-2.600c5.600.300 11.600 3.300 14.500 8.700-4-1.600-6.300-.9-7 1.600-.4 1.500 1.300 2.700 1.900 4.900-8.500-3.800-19.200-4.200-28.200-1Z"/><rect class="wc1" x="7.600" y="9.200" width="32" height="5.600" rx="2.800" transform="rotate(-1.500 24 12)"/><circle class="wc1" cx="43" cy="7.400" r="3.100"/>' }, // for the night
};
// The arm hangs down to its mouth while it speaks to you, and is folded up while it listens.
WEAR.headset.draw = WEAR.phones.draw.replace('<g class="left">', '<g class="left"><g class="arm"><path class="wb" d="M3 27.500C3 35 7.500 38 14.500 37.300"/><rect class="w1" x="12.800" y="34.500" width="7.200" height="5" rx="2.500" transform="rotate(-7 16 37)"/></g>');
// Sunglasses take the place of the eyes, and a moustache goes under them: both are part of its face, so they stay on with the
// headset or the nightcap. Half of each is drawn, the other half is its mirror image.
const twice = (half) => `${half}<g transform="translate(48 0) scale(-1 1)">${half}</g>`;
const SHADES = `<g class="bl-shades">${twice('<path class="sf" d="M24.200 17.950C19.500 16.700 13 16.300 8.200 16.900c-1.100.1-1.500.9-1.300 1.900l.3 1.300c.1.500.4.8.8 1C8.400 26.700 11.600 29.300 16 29.300c4.300 0 6.300-2.800 6.900-6.700.1-.8.500-1.100 1.300-1.100Z"/><path class="sl" d="M21.300 19.500c-3-.9-7-1.200-10.200-.9-.8.1-1.100.5-1 1.300.4 4.700 2.700 7.300 6 7.300 3.200 0 4.700-2.200 5.300-6.300.1-.7 0-1.200-.1-1.400Z"/>')}</g>`;
const TACHE = `<g class="bl-tache">${twice('<path d="M24.100 28.900c-1.300-1.300-3.500-1.700-5.300-.7-1.900 1-3 2.700-5 2.800-1.200.1-2-.5-2.200-1.500-.1-.6-.9-.6-1 0-.4 2.500 1.900 4.500 5.200 4.500 3.900 0 7-1.300 8.300-2.900Z"/>')}</g>`;
const LOWER = 5; // the mouth, under a moustache
const wears = (w) => (Array.isArray(w) ? w : [w]).filter((k) => WEAR[k]), ON = ['phones', 'headset', 'bow', 'beret', 'cap']; // round the drop, the last one on top
const wearSvg = (what) => (WEAR[what] ? `<g class="bl-wear ${what}">${WEAR[what].draw}</g>` : '');

// On a dark colour the eyes are light.
function isDark(hex) { const n = parseInt(hex.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) < 92; }

function blobFace(look, size) {
  const [x, y] = EYES, k = size <= 34 ? 1.2 : 1; // small: bigger eyes
  if (look.shades) return SHADES;
  const eye = (ex) => `<ellipse cx="${ex}" cy="${y}" rx="${2.8 * k}" ry="${4.6 * k}"/>`;
  return `<g class="bl-eyes">${eye(x - 5.8 * k)}${eye(x + 5.8 * k)}</g>`
    + `<g class="bl-stars">${[x - 6.2, x + 6.2].map((sx) => `<path d="M${sx} ${y - 5.6}l1.500 3.700 4 .300-3.100 2.600 1 3.900-3.400-2.100-3.400 2.100 1-3.900-3.100-2.600 4-.300z"/>`).join('')}</g>`
    + `<path class="bl-joy" d="M${x - 9.400} ${y + 1.800}q3.400-6.200 6.800 0M${x + 2.600} ${y + 1.800}q3.400-6.200 6.800 0"/>`;
}
// Not flat, and not a ball either: the drop has a second, deeper tone under it, like the edge of something soft and thick,
// and it is a touch lighter at the top. blob.css mixes the tones from its colour. The still ones have no shadow.
let blobs = 0; // every one needs its own names for its tones
function blobSvg(look, size = 26, floats = false) {
  const d = new Liquid(look.shape).path(24, 24, BLOB_R), fill = blobFill(look), id = 'bl' + ++blobs;
  return `<svg class="blob${isDark(fill) ? ' dark' : ''}" viewBox="0 0 48 48" width="${size}" height="${size}" style="--c:${fill}" aria-hidden="true"><defs>`
    + `<linearGradient id="${id}" x1=".3" y1="0" x2=".6" y2="1"><stop class="bl-hi" offset="0"/><stop class="bl-mid" offset=".6"/></linearGradient>`
    + `<radialGradient id="${id}s"><stop offset=".55" stop-opacity=".3"/><stop offset=".76" stop-opacity=".12"/><stop offset=".9" stop-opacity=".03"/><stop offset="1" stop-opacity="0"/></radialGradient></defs>`
    + (floats ? `<ellipse class="bl-shadow" cx="24" cy="31.500" rx="23.500" ry="21.500" fill="url(#${id}s)"/>` : '')
    + `<path class="bl-deep" d="${d}" transform="translate(0 ${DEEP})"/><path class="bl-more"/><path class="bl-body" d="${d}" fill="url(#${id})"/>`
    + `<g class="bl-face"><g class="bl-look">${blobFace(look, size)}</g><path class="bl-mouth" d="${mouthPath(MOUTHS.rest)}"${look.tache ? ` transform="translate(0 ${LOWER})"` : ''}/><g class="bl-hair">${look.tache ? TACHE : ''}</g><g class="bl-on-face">${wears(look.wear).filter((w) => WEAR[w].at === 'face').map(wearSvg).join('')}</g></g><g class="bl-on-body">${ON.filter((w) => wears(look.wear).includes(w)).map(wearSvg).join('')}</g></svg>`;
}

function liveBlob(host, first, size) {
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let look = { ...first }, q = new Liquid(look.shape), x = 0, y = 0, vx = 0, vy = 0, lean = [0, 0], gaze = [0, 0], raf = 0, last = 0, musing = 0, joys = 0, petted = 0;
  let wind = [0, 0], held = false; // how fast it is being pulled over the screen, in its own widths a second
  let more = 0, vmore = 0, wants = 0; // the little drop: how far out it is
  let lips = MOUTHS.rest.slice(), mood = 'rest', brief = '', briefly = 0, warm = 0, loud = 0, saying = null, worn = []; // the mouth now, and what it wants: a mood, or something short that goes first
  host.innerHTML = blobSvg(look, size, true);
  const svg = host.firstChild, body = svg.querySelector('.bl-body'), face = svg.querySelector('.bl-face'), extra = svg.querySelector('.bl-more');
  const eyes = svg.querySelector('.bl-look'), mouth = svg.querySelector('.bl-mouth'), hair = svg.querySelector('.bl-hair'), shadow = svg.querySelector('.bl-shadow'), deep = svg.querySelector('.bl-deep');
  // Something else on, or off: it drops into place, and what it wore before pops off.
  const onBody = svg.querySelector('.bl-on-body'), onFace = svg.querySelector('.bl-on-face');
  let dressed = wears(look.wear);
  const found = () => { worn = [...onBody.children].map((el) => ({ el, at: WEAR[el.classList[1]].at, cups: [...el.querySelectorAll('.left, .right')] })); };
  found();
  const wish = () => { // the mouth it is going to; it smiles wider the closer you are
    if (saying !== null) return [2.8 + saying * 0.7, 2.2 - saying * 1.2, saying * 4.4]; // its own voice moves it
    const m = MOUTHS[brief || mood];
    if (!brief && mood === 'rest') return m.map((v, i) => v + (MOUTHS.near[i] - v) * warm);
    return !brief && mood === 'oh' ? [m[0] + loud, m[1], m[2] * (0.35 + loud)] : m; // your voice opens it
  };
  const paint = () => {
    const cx = 24 + x, cy = 24 + y;
    const round = q.points(cx, cy, BLOB_R), edge = smooth(round); body.setAttribute('d', edge); deep.setAttribute('d', edge);
    if (worn.length) {
      let l = 99, r = -99, t = 99, b = -99; for (const [px, py] of round) { l = Math.min(l, px); r = Math.max(r, px); t = Math.min(t, py); b = Math.max(b, py); }
      const gx = gaze[0] * 0.35, tilt = Math.max(-14, Math.min(14, (x + wind[0] * 0.4) * 2)); // it leans a little behind when it moves
      for (const { el, at, cups } of worn) if (at === 'top') el.style.transform = `translate(${(cx - 24 + gx).toFixed(2)}px, ${(t - 3.6).toFixed(2)}px) rotate(${(-tilt).toFixed(1)}deg)`;
      else if (at === 'foot') el.style.transform = `translate(${(cx - 24 + gx * 0.6).toFixed(2)}px, ${(b - 44.6).toFixed(2)}px)`;
      else { el.style.transform = `translate(${(cx - 24 + gx * 0.5).toFixed(2)}px, ${((t - 3.6) * 0.7).toFixed(2)}px)`; cups[0].style.transform = `translate(${(l - 3.6 - cx + 24).toFixed(2)}px, 0)`; cups[1].style.transform = `translate(${(r - 44.4 - cx + 24).toFixed(2)}px, 0)`; }
    }
    face.style.transform = `translate(${(x * 1.15 + gaze[0]).toFixed(2)}px, ${(y * 1.15 + gaze[1]).toFixed(2)}px)`;
    mouth.setAttribute('d', mouthPath(lips)); if (look.tache) hair.style.transform = `translate(0, ${(-lips[2] * 0.22).toFixed(2)}px)`; // it goes up and down with its lip
    const up = Math.max(0, -y); // off the ground: the shadow stays behind, smaller and lighter
    shadow.style.transform = `translate(${(x * 0.5).toFixed(2)}px, ${(Math.max(0, y) * 0.6 + up * 0.25).toFixed(2)}px) scale(${(1 - up * 0.018).toFixed(3)})`; shadow.style.opacity = (1 - up * 0.05).toFixed(3);
    if (more > 0.02) {
      const r = 5.2 * Math.min(1.15, more), far = BLOB_R * 0.8 + 9 * more, mx = cx + far * Math.cos(MORE), my = cy + far * Math.sin(MORE);
      extra.setAttribute('d', `M${mx - r} ${my}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z` + neck(cx, cy, BLOB_R * 0.9, mx, my, r));
    } else extra.removeAttribute('d');
  };
  const frame = (now) => {
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 1 / 60);
    last = now;
    for (let t = dt; t > 0; t -= 1 / 240) {
      const h = Math.min(t, 1 / 240);
      vx += ((lean[0] - wind[0] * 0.5 - x) * 260 - vx * 15) * h; vy += ((lean[1] - wind[1] * 0.5 - y) * 260 - vy * 15) * h; x += vx * h; y += vy * h;
      vmore += ((wants - more) * 220 - vmore * 17) * h; more += vmore * h;
    }
    const drag = Math.exp(-dt * (held ? 9 : 14)); wind = [wind[0] * drag, wind[1] * drag];
    const moves = q.step(dt, vx / 40 + wind[0], vy / 40 + wind[1]), to = wish(), by = 1 - Math.exp(-dt * 17); let talks = false;
    lips = lips.map((v, i) => { if (Math.abs(to[i] - v) > 0.02) talks = true; return v + (to[i] - v) * by; });
    paint();
    raf = moves || talks || Math.hypot(vx, vy) > 0.4 || Math.hypot(...wind) > 0.05 || Math.abs(wants - more) > 0.01 || Math.abs(vmore) > 0.05 || Math.hypot(lean[0] - x, lean[1] - y) > 0.04 ? requestAnimationFrame(frame) : 0;
    if (!raf) last = 0;
  };
  const go = () => {
    if (still.matches) { q.settle(); lips = wish(); [x, y] = [0, 0]; wind = [0, 0]; more = wants; paint(); return; }
    if (!raf) raf = requestAnimationFrame(frame);
  };
  const api = {
    el: svg,
    get look() { return look; },
    blink() { const e = svg.querySelector('.bl-eyes'); if (e && !still.matches && !svg.classList.contains('asleep')) e.animate([{ transform: 'scaleY(1)' }, { transform: 'scaleY(.08)', offset: 0.45 }, { transform: 'scaleY(1)' }], { duration: 170, easing: 'ease-in-out' }); },
    hop(how = 1) { vy -= 150 * how; q.poke(-Math.PI / 2, 0.1 * how); go(); },
    press() { q.poke(-Math.PI / 2, -0.24); go(); },
    // It lands on something: flat against it, and everything wobbles. angle: which way is down for it.
    splat(angle, how = 0.6) { wind = [0, 0]; q.poke(angle, -0.2 - 0.2 * how); api.mouth(how > 0.5 ? 'yawn' : 'oh', 170); if (how > 0.4) { svg.classList.add('squint'); setTimeout(() => svg.classList.remove('squint'), 130); } go(); },
    tap(angle = Math.PI / 2, how = 0.05) { q.poke(angle, how); go(); }, // a ripple
    async joy(how = 1, ms = 900) { const n = ++joys; svg.classList.add('joy'); api.mouth('joy', ms); if (how) api.hop(how); await wait(ms); if (n === joys) svg.classList.remove('joy'); },
    // A mouth for a moment; without a time it is the mood it stays in.
    mouth(name, ms) { if (!ms) mood = name; else { brief = name; clearTimeout(briefly); briefly = setTimeout(() => { brief = ''; go(); }, ms); } go(); },
    warm(how) { if (Math.abs(how - warm) > 0.04) { warm = how; go(); } }, // how close you are, 0 to 1
    speak(level) { if (level === null ? saying !== null : true) { saying = level; go(); } }, // how loud its voice is right now, 0 to 1; null: it is done
    dress(what) {
      const now = wears(what), fresh = now.filter((w) => !dressed.includes(w)); if (!fresh.length && now.length === dressed.length) return; dressed = now;
      onFace.innerHTML = now.filter((w) => WEAR[w].at === 'face').map(wearSvg).join(''); onBody.innerHTML = ON.filter((w) => now.includes(w)).map(wearSvg).join('');
      if (!still.matches) for (const w of fresh) { const el = (WEAR[w].at === 'face' ? onFace : onBody).querySelector('.' + w); el.animate([{ opacity: 0, translate: '0 -9px' }, { opacity: 1, translate: '0 1.6px', offset: 0.62 }, { translate: '0 0' }], { duration: 260, easing: 'ease-out' }); }
      found(); q.poke(-Math.PI / 2, -0.12); api.blink(); go();
    },
    talk() { api.mouth(brief === 'oh' ? 'hmm' : 'oh', 130); }, // a word comes out
    async yawn() { svg.classList.add('squint'); api.mouth('yawn', 820); q.poke(Math.PI / 2, 0.1); go(); await wait(820); svg.classList.remove('squint'); },
    // Shaken about: its eyes go round.
    async dizzy() { api.mouth('oh', 1300); const n = ++joys; for (let i = 0; i < 26 && n === joys; i++) { const a = i * 0.75, k = 1 - i / 26; gaze = [Math.cos(a) * 3.4 * k, Math.sin(a) * 3 * k]; lean = [Math.cos(a) * 1.8 * k, 0]; go(); await wait(48); } api.gaze(); },
    // Stroked: eyes shut, a wide smile, and it leans into your hand.
    pet(side) { api.joy(0, 700); lean = [side * 2.2, 0.8]; q.poke(side > 0 ? 0 : Math.PI, 0.06); clearTimeout(petted); petted = setTimeout(() => api.gaze(), 700); go(); },
    // Pulled over the screen: it goes long the way it moves and its body hangs behind a little.
    pull(px, py, on = true) { if (on && !held) api.mouth('oh', 60000); held = on; wind = [wind[0] * 0.6 + px * 0.4, wind[1] * 0.6 + py * 0.4]; const w = Math.hypot(...wind); if (w > 14) wind = wind.map((v) => (v * 14) / w); go(); },
    drop() { held = false; api.mouth('rest', 1); q.poke(Math.atan2(wind[1], wind[0]), -0.16); go(); },
    // Shakes its head: no.
    async shake() { api.mouth('sad', 1500); for (const v of [-1, 1, -0.7, 0.4]) { gaze = [v * 3.4, 0]; lean = [v * 1.6, 0]; go(); await wait(95); } api.gaze(); },
    // Your voice, 0 to 1.
    hear(level) { loud = level; if (level > 0.04) { q.poke(Math.random() * 6.283, 0.02 + level * 0.11); go(); } },
    // The eyes, and a little of the body, towards a point (from its middle, in dots); none: straight ahead.
    gaze(dx, dy) {
      if (dx == null) { gaze = [0, 0]; lean = [0, 0]; go(); return; }
      const far = Math.hypot(dx, dy) || 1, by = Math.min(1, far / 70);
      gaze = [(dx / far) * 3.6 * by, (dy / far) * 3 * by]; lean = [(dx / far) * 1.3 * by, (dy / far) * 1.1 * by];
      go();
    },
    shape(name) { q.become(name || look.shape); q.poke(Math.PI / 2, 0.08); go(); }, // another shape for a moment
    more(on) { wants = on ? 1 : 0; go(); },
    sleep(on) { if (on !== svg.classList.contains('asleep')) { svg.classList.toggle('asleep', on); mood = on ? 'sleep' : 'rest'; if (on) api.gaze(); go(); } },
    listen(on) { svg.classList.toggle('hearing', on); loud = 0; api.mouth(on ? 'oh' : 'rest'); },
    async wide() { api.mouth('oh', 520); svg.classList.add('hearing'); await wait(420); svg.classList.remove('hearing'); }, // big eyes, for a moment
    // Another shape, another colour: the same liquid runs into it.
    become(next, now) {
      const eyed = !!look.shades !== !!next.shades, haired = !!look.tache !== !!next.tache, fill = blobFill(next);
      look = { ...next };
      if (now && now !== size) { size = now; svg.setAttribute('width', size); svg.setAttribute('height', size); }
      if (!musing) q.become(look.shape);
      svg.style.setProperty('--c', fill); svg.classList.toggle('dark', isDark(fill));
      if (eyed) eyes.innerHTML = blobFace(look, size);
      if (haired) { hair.innerHTML = look.tache ? TACHE : ''; mouth.setAttribute('transform', `translate(0 ${look.tache ? LOWER : 0})`); }
      const fresh = eyed && look.shades ? eyes.firstElementChild : haired && look.tache ? hair.firstElementChild : null; // put on like the rest: it drops into place
      if (fresh && !still.matches) fresh.animate([{ opacity: 0, translate: '0 -9px' }, { opacity: 1, translate: '0 1.6px', offset: 0.62 }, { translate: '0 0' }], { duration: 260, easing: 'ease-out' });
      q.poke(Math.random() * 6.28, 0.12); go();
    },
    // Thinking: it turns round and never keeps one shape.
    think(on) {
      if (on === !!musing) return;
      if (!on) { clearInterval(musing); musing = 0; q.spin = 0; q.melt = 7; q.become(look.shape); gaze = [0, 0]; svg.classList.remove('musing'); api.mouth('rest'); return; }
      if (still.matches) { musing = setInterval(() => {}, 1e9); return; }
      const shapes = ['clover', 'pebble', 'flower', 'bean', 'puddle']; let i = 0;
      const next = () => { q.become(shapes[i++ % shapes.length]); q.poke(i * 1.9, 0.07); gaze = [[-2.4, -1.8], [2.4, -1.8], [0, -2.4]][i % 3]; go(); };
      q.spin = 1.7; q.melt = 5; svg.classList.add('musing'); api.mouth('hmm'); musing = setInterval(next, 720); next();
    },
    get resting() { return !raf; },
  };
  return api;
}
