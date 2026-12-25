// Blob's site. The page is a row of scenes, and he goes through them as you scroll.
//
// How it works: every place he can be is an <i class="stop"> in the page. It says from where to where in its scene he stays
// there (data-in, data-out: 0 is when the scene stands still, 1 is when it leaves) and how big he is. Between two stops he
// jumps. So the scroll decides where he should be; a spring takes him there, and his own body (liquid.js) does the rest.
(() => {
  const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mid = (a, v, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, part = (p, a, b) => mid(0, (p - a) / (b - a), 1);
  const ease = (k) => k * k * (3 - 2 * k), out = (k) => 1 - (1 - k) ** 3;
  let vw = 0, vh = 0, top = scrollY, walk = null; // walk: on a phone the stairs come by, one at a time

  // --- Him ------------------------------------------------------------------------------------------------------
  const BIG = 320, host = $('#him'), look = { color: 'blue', shape: 'drop', wear: 'none' }, face = liveBlob(host, look, BIG), acts = blobActs(face, look);
  Object.assign(face.el.style, { left: -BIG / 2 + 'px', top: -BIG / 2 + 'px' });
  const FEET = 41 / 48 / 2; // from his middle to the ground, as a part of his size
  const him = { x: 0, y: -300, vx: 0, vy: 0, size: 160, held: false, air: false, on: null, fall: still ? 1 : 0 };
  let mine = 'none'; // what you dressed him in
  const wearing = (w) => { face.dress(w); };

  // --- The scenes: what they look like at p, from 0 (it stands still) to 1 (it goes) -------------------------------
  const scenes = $$('.s').map((el) => { el.style.setProperty('--paint', el.dataset.paint); return { el, pin: $('.pin', el), name: el.classList[1], p: 0, top: 0, room: 1 }; });
  const words = $$('.word').map((w) => ({ l: $('.l', w), b: $('.b', w), B: $('.B', w), x: 0, v: 0 }));

  // A wallpaper out of the same liquid.
  { const wall = $('.wall'); wall.innerHTML = [['#10305f', 300, 820, 620, 'bean'], ['#1b4c92', 1330, 930, 520, 'clover'], ['#2f6fc6', 1500, 1040, 330, 'pebble'], ['#0f2a52', 1180, 60, 300, 'puddle']].map(([c, x, y, r, s]) => `<path fill="${c}" d="${new Liquid(s).path(x, y, r)}"/>`).join(''); }

  // The periodic table, drawn from a list.
  { const names = 'H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og'.split(' ');
    const starts = [1, 3, 11, 19, 37, 55, 87], last = [2, 10, 18, 36, 54, 86, 118];
    $('.table').innerHTML = names.map((n, i) => { const z = i + 1, row = last.findIndex((l) => z <= l), k = z - starts[row], back = last[row] - z; let col, at = row + 1, block;
      if (row > 4 && k > 1 && k < 16) { col = k + 1; at = row + 4; block = 'f'; } else if (k < (row ? 2 : 1)) { col = k + 1; block = 's'; } else { col = 18 - back; block = back < 6 ? 'p' : 'd'; } if (z === 2) block = 's';
      return `<i style="grid-area:${at}/${col};--k:${{ s: '#ffc2be', p: '#ffe7a3', d: '#bcd8ff', f: '#bdecce' }[block]}">${n}</i>`; }).join(''); }

  // The fall: 80 metres, and the clock is your scroll.
  const rock = { at: (t) => [195 + 86 * t, 350 - ((80 - 4.9 * t * t) / 80) * 266], end: Math.sqrt(80 / 4.9) };
  $('.ticks').innerHTML = [0, 20, 40, 60, 80].map((m) => { const y = 350 - (m / 80) * 266; return `<path d="M64 ${y}h12"/><text x="54" y="${y + 5}">${m}</text>`; }).join('');

  // The stairs: five blocks, each with a front, a top and a side.
  const WAYS = [['Click him', 'He opens right where he is.'], ['Say “hey Blob”', 'No button and no typing.', 'headset'], ['Press the Copilot key', 'It finally does something.'], ['Pick a part of the screen', 'He looks at that part and nothing else.'], ['Or just say which line', '“Explain question two.” He goes and stands next to it.']];
  const world = $('.world'), blocks = WAYS.map(([a, b, wear], i) => {
    const e = document.createElement('div'); e.className = 'step'; e.innerHTML = `<b class="r"></b><b class="t"></b><b class="f">${a}<small>${b}</small></b><i class="stop" data-size="13" data-look="pointer" data-stair${wear ? ` data-wear="${wear}"` : ''}></i>`;
    const s = $('.stop', e); s.dataset.in = (0.06 + i * 0.19).toFixed(3); s.dataset.out = (0.14 + i * 0.19).toFixed(3); world.append(e); return e;
  });

  // His skin, loose: the same springs, with the points showing.
  const skin = new Liquid('drop'), pts = $('.pts'); pts.innerHTML = '<circle r="7"/>'.repeat(24); let poked = 0;
  const drawSkin = (dt) => { skin.step(dt); const p = skin.points(150, 150, 104); $('.skin').setAttribute('d', smooth(p)); [...pts.children].forEach((c, i) => { c.setAttribute('cx', p[i][0].toFixed(1)); c.setAttribute('cy', p[i][1].toFixed(1)); }); };
  drawSkin(0);
  const plates = $$('.plate'), parts = $$('.parts li'), spin = { x: 0, z: 0, vx: 0, vz: 0, held: false };

  const letter = $('.letter'), text = $('.text'), whole = text.textContent; let mailed = '';
  const lap = { x: 0, y: 0 };
  const SHOW = {
    hero() {},
    lap(p) {
      const open = ease(part(p, 0.13, 0.36)), pop = out(part(p, 0.47, 0.55)), into = ease(part(p, 0.74, 1));
      $('.lid').style.transform = `rotateX(${mix(-89.5, 0, open)}deg)`;
      Object.assign($('.mini').style, { transform: `scale(${mix(0.7, 1, pop)})`, opacity: pop }); for (const t of $$('.mini p')) t.style.opacity = 1 - part(p, 0.74, 0.84);
      $('.laptop').style.transform = `translate(${lap.x * into}px, ${lap.y * into}px) scale(${mix(1, 13, into ** 2.2)})`;
      $('.lap .mid').style.opacity = 1 - part(p, 0.72, 0.8);
    },
    hints(p) {
      const k = ease(part(p, -0.16, 0.24)), away = ease(part(p, 0.94, 1.2)); $('.panel').style.transform = `rotateX(${mix(16, 3, k)}deg) rotateY(${mix(-38, -9, k) + away * 16}deg)`;
      $$('.msg').forEach((m, i) => m.classList.toggle('on', p > 0.03 + i * 0.112));
    },
    draw(p) {
      const up = out(part(p, -0.24, 0.1)), turn = ease(part(p, 0.64, 0.8)), t = part(p, 0.1, 0.58) * rock.end;
      $('.board').style.transform = `rotateX(${mix(58, 5, up)}deg) rotateZ(${mix(-14, 0, up)}deg) rotateY(${mix(11, 191 - 3, turn)}deg)`;
      const [x, y] = rock.at(t); Object.entries({ cx: x, cy: y - 13 * (1 - t / rock.end) }).forEach(([k, v]) => $('.rock').setAttribute(k, v.toFixed(1)));
      let d = ''; for (let s = 0; s <= t; s += 0.08) { const q = rock.at(s); d += `${d ? 'L' : 'M'}${q[0].toFixed(1)} ${q[1].toFixed(1)}`; } $('.way').setAttribute('d', d);
      $('.marks').innerHTML = [1, 2, 3].filter((s) => s < t).map((s) => { const q = rock.at(s); return `<circle cx="${q[0]}" cy="${q[1]}" r="8"/><text x="${q[0] + 16}" y="${q[1] - 6}">${s} s</text>`; }).join('');
      $('.now').textContent = `t = ${t.toFixed(1)} s`; $('.high').textContent = `${Math.round(Math.abs(80 - 4.9 * t * t))} m`;
      const [a, b] = $('.swap').children; a.style.opacity = 1 - part(turn, 0.2, 0.5); a.style.transform = `translateY(${-24 * turn}px)`; b.style.opacity = part(turn, 0.42, 0.72); b.style.transform = `translateY(${24 * (1 - turn)}px)`; b.ariaHidden = turn < 0.5;
    },
    stairs(p) { world.style.transform = `${walk ? `translate(${-(mid(0, (p - 0.1) / 0.76, 1) * 4 - 1.7) * walk.x}px, ${-(mid(0, (p - 0.1) / 0.76, 1) * 4 - 2.1) * walk.y}px)` : `translateY(${mix(0.05, -0.17, p) * vh}px)`} rotateX(${mix(-22, -15, p)}deg) rotateY(${mix(-34, -20, p)}deg)`; },
    apart(p) {
      const open = ease(part(p, 0.02, 0.26)) * (1 - ease(part(p, 0.95, 1.15))), one = Math.min(4, Math.floor(part(p, 0.16, 0.92) * 5)), gap = mix(7, Math.min(vh * (vw < 860 ? 0.082 : 0.125), 104), open), size = plates[0].offsetWidth;
      $('.spin').style.transform = `rotateX(${mix(38, 58, open) + spin.x}deg) rotateZ(${mix(-22, -40, open) + spin.z}deg) translateZ(${-gap * 1.9}px)`;
      for (const e of plates) { const n = +e.dataset.n, on = open > 0.5 && n === one; e.out = mix(e.out || 0, on && n ? 1 : 0, 0.16); e.style.transform = `translate3d(${-44 * e.out}%, ${22 * e.out}%, ${(4 - n) * gap}px)`; e.classList.toggle('off', open > 0.5 && !on); }
      parts.forEach((l, i) => l.classList.toggle('on', open > 0.5 && i === one)); return size;
    },
    mail(p) {
      const k = out(part(p, -0.3, 0.14)); if (!mailed) { letter.style.transform = `rotateX(${mix(40, 4, k)}deg) rotateY(${mix(46, 13, k)}deg) translateZ(${mix(-260, 0, k)}px)`; text.textContent = whole.slice(0, Math.round(whole.length * part(p, 0.08, 0.6))); }
    },
    dress() {}, end(p) { bed.style.transform = still ? '' : `translateY(${((1 - out(part(p, -0.35, 0.42))) * 46).toFixed(2)}%)`; },
  };

  // --- The last page: night, and morning when you wake him ---------------------------------------------------------
  // The dot of the i is him, so the letter itself has none. Both words are as wide as the page.
  const bed = $('.bed'), time = $('.bed .time'), end = $('.end'), dot = document.createElement('i'); let day = false;
  Object.assign(dot, { className: 'stop' }); Object.assign(dot.dataset, { in: '.5', out: '2', size: 'dot', look: 'pointer', wear: 'cap', sleep: '', play: '' });
  function says(word) { const [a, z] = word.split('i'), i = document.createElement('span'); i.className = 'i'; i.textContent = '\u0131'; i.append(dot); time.replaceChildren(a, i, z); }
  function fitBed() { // as wide as the page, never more than its part of the height, and above the last line
    const foot = end.querySelector('footer'); bed.style.bottom = foot.offsetHeight + parseFloat(getComputedStyle(foot).bottom) + (vw < 860 ? 20 : 40) + 'px';
    bed.style.fontSize = '100px'; const each = [...bed.children].map((e) => e.offsetWidth), row = vw < 860 ? Math.max(...each) : each[0] + each[1] + 22, edge = parseFloat(getComputedStyle(foot).paddingLeft);
    bed.style.fontSize = Math.min(((vw - edge * 2) / row) * 100, vh * (vw < 860 ? 0.26 : 0.46)).toFixed(2) + 'px';
  }
  function wakeUp(on) {
    day = on; end.classList.toggle('day', on); wake(); end.style.setProperty('--paint', on ? '#ffd45e' : '#000000'); document.documentElement.style.background = on ? '#ffd45e' : ''; says(on ? 'morning.' : 'night.'); bed.setAttribute('aria-label', on ? 'Good morning.' : 'Good night.'); $('.wake').textContent = on ? 'Let him sleep' : 'Wake him up';
    fitBed(); him.on = null; him.vy -= vh * 1.7; him.loose = true; quiet = performance.now(); wake(); if (on) setTimeout(() => { if (day) { acts.do('stretch'); face.joy(1.4); } }, 620);
  }
  says('night.');

  // --- Where everything is ------------------------------------------------------------------------------------------
  let stops = [];
  function measure() {
    vw = document.documentElement.clientWidth; vh = innerHeight;
    const slim = vw < 860, W = slim ? Math.min(vw * 0.4, 230) : Math.min(vw * 0.172, 300), H = Math.min(vh * 0.112, W * 0.62), D = W * 0.86; walk = slim ? { x: W * 0.92, y: H * 1.02 } : null;
    blocks.forEach((e, i) => { const tall = vh * 1.1, [r, t, f] = e.children; e.style.transform = `translate3d(${(i - 2.5) * W}px, ${(i - 1.7) * H}px, ${D / 2}px)`;
      Object.assign(f.style, { width: W + 1 + 'px', height: tall + 'px' }); Object.assign(t.style, { width: W + 'px', height: D + 'px', transform: `translateZ(${-D}px) rotateX(-90deg)`, transformOrigin: '0 0' }); t.style.transform = `translateZ(${-D}px) rotateX(90deg)`;
      Object.assign(r.style, { width: D + 'px', height: tall + 'px', transform: `translateX(${W}px) rotateY(90deg)`, height: (i < 4 ? H + 2 : tall) + 'px' }); $('.stop', e).style.transform = `translate3d(${W / 2}px, 0, ${-D / 2}px)`; });
    for (const s of scenes) { s.top = s.el.offsetTop; s.room = Math.max(1, s.el.offsetHeight - vh); }
    // The laptop: how far the little panel on its screen is from the middle of the window, so that we can go into it.
    { const l = $('.laptop'), m = $('.mini'), was = [l.style.transform, $('.lid').style.transform, m.style.transform]; l.style.transform = $('.lid').style.transform = m.style.transform = 'none'; const a = l.getBoundingClientRect(), b = m.getBoundingClientRect(), pin = $('.lap .pin').getBoundingClientRect(), cx = b.x + b.width / 2, cy = b.y + b.height / 2;
      l.style.transformOrigin = `${cx - a.x}px ${cy - a.y}px`; lap.x = vw / 2 - cx; lap.y = pin.y + vh / 2 - cy; [l.style.transform, $('.lid').style.transform, m.style.transform] = was; }
    fitBed();
    const small = Math.min(vw, vh);
    stops = $$('.stop').map((el) => { const s = scenes.find((x) => x.el.contains(el)), d = el.dataset, w = el.closest('.word');
      return { el, s, d, from: s.top + d.in * s.room, to: s.top + d.out * s.room, size: () => (d.size === 'o' ? (w.offsetWidth * 168) / 592.4 / (41 / 48) : d.size === 'dot' ? parseFloat(getComputedStyle(bed).fontSize) * 0.6 : d.size === 'lap' ? $('.screen').offsetWidth * 0.12 : (small * d.size) / 100) }; }).sort((a, b) => a.from - b.from);
    for (const s of scenes) { s.p = NaN; }
  }

  // The top edge of a scene is liquid too: it bulges when you pull the page over it.
  const rims = scenes.map((s, i) => { if (!i || scenes[i - 1].el.dataset.paint === s.el.dataset.paint || s.name === 'hints') return null; const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'rim'); svg.innerHTML = '<path/>'; s.el.prepend(svg); return { s, path: svg.firstChild, h: Array(9).fill(0), v: Array(9).fill(0) }; }).filter(Boolean);
  function pourRim(r, dt, speed) {
    const pull = mid(-70, speed * 0.035, 105); let moves = 0;
    for (let n = 0; n < 3; n++) for (let i = 0; i < 9; i++) { const want = (14 + pull * (0.8 + 0.35 * Math.sin(i * 2.4))) * Math.sin((Math.PI * i) / 8), h = dt / 3; r.v[i] += ((want - r.h[i]) * 130 - r.v[i] * 9 + ((r.h[i - 1] ?? 0) + (r.h[i + 1] ?? 0) - 2 * r.h[i]) * 60) * h; r.h[i] += r.v[i] * h; moves += Math.abs(r.v[i]); }
    const pt = r.h.map((h, i) => [(vw * i) / 8, 150 - h]); let d = `M-10 152L-10 150L${pt[0][0]} ${pt[0][1].toFixed(1)}`;
    for (let i = 0; i < 8; i++) { const a = pt[i - 1] || pt[i], b = pt[i], c = pt[i + 1], e = pt[i + 2] || c; d += `C${(b[0] + (c[0] - a[0]) / 6).toFixed(1)} ${(b[1] + (c[1] - a[1]) / 6).toFixed(1)} ${(c[0] - (e[0] - b[0]) / 6).toFixed(1)} ${(c[1] - (e[1] - b[1]) / 6).toFixed(1)} ${c[0].toFixed(1)} ${c[1].toFixed(1)}`; }
    r.path.setAttribute('d', d + `L${vw + 10} 152Z`); return moves > 6;
  }

  // --- Every frame, as long as something moves ----------------------------------------------------------------------
  const spot = (s) => { const r = s.el.getBoundingClientRect(), size = s.size(); let y = r.y; if (!('mid' in s.d)) y -= size * FEET * 0.94; if ('lift' in s.d) y -= size * 0.3; return { x: r.x, y, size }; };
  function goal() {
    let i = stops.findLastIndex((s) => top >= s.from); if (i < 0) i = 0; const s = stops[i], n = stops[i + 1];
    if (top <= s.to || !n) return { ...spot(s), stop: s, k: 0 };
    const k = (top - s.to) / (n.from - s.to), a = spot(s), b = spot(n), e = mix(k, ease(k), 0.6), stair = 'stair' in n.d && 'stair' in s.d, high = stair ? vh * 0.1 : Math.min(vh * 0.24, 60 + Math.abs(b.x - a.x) * 0.25);
    return { x: mix(a.x, b.x, e), y: mix(a.y, b.y, stair ? k * k : e) - high * 4 * k * (1 - k), size: mix(a.size, b.size, ease(k)), stop: k > 0.5 ? n : s, k };
  }
  function push(w, how) { w.v += how; }
  function lands(stop, how) {
    dispatchEvent(new CustomEvent('lands', { detail: how })); face.splat(Math.PI / 2, how); const w = stop.el.closest('.word'); if (w) push(words[$$('.word').indexOf(w)], how * 300);
    if (stop.s.name === 'apart') skin.poke(-Math.PI / 2, -0.3);
    if (stop.s.name === 'end' && !still) dot.parentElement.animate([{ transform: 'none' }, { transform: `scale(1.08, ${1 - 0.13 * how})`, offset: 0.25 }, { transform: 'scale(0.98, 1.03)', offset: 0.6 }, { transform: 'none' }], { duration: 420, easing: 'ease-out' });
  }
  function arrives(stop) {
    const d = stop.d; if (him.on === stop) return; him.on = stop;
    const sleeps = 'sleep' in d && !day; wearing(sleeps || !('sleep' in d) ? d.wear || mine : mine); face.sleep(sleeps); host.classList.toggle('play', 'play' in d);
  }
  const menu = $('.bar'); let under = null, tint = '';
  let raf = 0, last = 0, speed = 0, quiet = performance.now(), idle = 0;
  function frame(now) {
    const dt = Math.min(0.04, last ? (now - last) / 1000 : 1 / 60); last = now;
    const y = scrollY, moved = y - top; top = y; speed = mix(speed, moved / dt, 0.35); if (Math.abs(moved) > 0.5) quiet = now;
    let busy = Math.abs(speed) > 4;
    for (const s of scenes) { const p = (top - s.top) / s.room, seen = top + vh > s.top - 160 && top < s.top + s.el.offsetHeight; if (seen && (p !== s.p || s.name === 'apart')) SHOW[s.name](p); s.p = p; s.seen = seen; }
    const over = scenes.findLast((s) => s.top <= top + 28) || scenes[0], c = over.el.style.getPropertyValue('--paint'); if (over !== under || c !== tint) { under = over; tint = c; menu.style.setProperty('--on', c); menu.classList.toggle('light', c !== '#000000'); menu.classList.toggle('first', over === scenes[0]); } // the menu takes the colour of what is under it
    for (const r of rims) if (r.s.seen && r.s.top + 160 > top) busy = pourRim(r, dt, speed) || busy;
    const g = goal(); arrives(g.stop);
    if (him.fall < 1) { // the very first thing: he falls into his own name
      him.fall = Math.min(1, him.fall + dt / 0.62); const k = him.fall ** 2; him.x = g.x; him.y = mix(-g.size, g.y, k); him.vy = ((g.y + g.size) * 2 * him.fall) / 0.62; him.size = g.size; busy = true; if (him.fall === 1) { him.vy = 0; lands(g.stop, 1); setTimeout(() => face.mouth('near', 1400), 260); }
    } else if (still) Object.assign(him, { x: g.x, y: g.y, size: g.size });
    else {
      const to = him.held ? him.hand : g, stiff = him.held ? 700 : g.k ? 340 : 560, soft = him.held ? 40 : g.k ? 30 : him.loose ? 11 : 38; if (Math.abs(to.y - him.y) > vh * 1.6) Object.assign(him, { x: to.x, y: to.y, vx: 0, vy: 0 });
      for (let n = 0; n < 4; n++) { const h = dt / 4, st = him.loose ? 150 : stiff; him.vx += ((to.x - him.x) * st - him.vx * soft) * h; him.vy += ((to.y - him.y) * st - him.vy * soft) * h; him.x += him.vx * h; him.y += him.vy * h; }
      him.size += (g.size - him.size) * (1 - Math.exp(-dt * 16));
      const w = Math.hypot(him.vx, him.vy) / him.size; if (w > 0.6) { const most = Math.min(1, 3.4 / w) / him.size; face.pull(him.vx * most, him.vy * most, him.held); } // pulled long, never thin
      const air = g.k > 0.06 && g.k < 0.94; if (him.air && !air) lands(g.stop, mid(0.3, w / 7, 1)); him.air = air; if (him.loose && w < 0.2 && Math.hypot(to.x - him.x, to.y - him.y) < 3) him.loose = false;
      busy = busy || w > 0.02 || him.held || him.loose || Math.abs(g.size - him.size) > 0.3;
    }
    host.style.transform = `translate(${him.x.toFixed(2)}px, ${him.y.toFixed(2)}px) scale(${(him.size / BIG).toFixed(4)})`;
    for (const w of words) { w.v += (-w.x * 420 - w.v * 11) * dt; w.x += w.v * dt; if (Math.abs(w.v) + Math.abs(w.x) > 0.1) { busy = true; w.l.style.transform = `translateX(${(-w.x).toFixed(2)}px)`; w.b.style.transform = `translateX(${w.x.toFixed(2)}px)`; w.B.style.transform = `translateX(${(-w.x * 0.5).toFixed(2)}px)`; } }
    const loose = scenes[5];     if (loose.seen) { if (!spin.held) { for (const a of ['x', 'z']) { spin['v' + a] += (-spin[a] * 60 - spin['v' + a] * 9) * dt; spin[a] += spin['v' + a] * dt; } }
      if (now - poked > 1500) { poked = now; skin.poke(Math.random() * 6.28, 0.16); } drawSkin(dt); const t = now / 1000; let d = ''; for (let i = 0; i <= 24; i++) d += `${i ? 'L' : 'M'}${42 + i * 9} ${(150 + Math.sin(i * 0.9 + t * 7) * 52 * Math.sin((Math.PI * i) / 24) * (0.55 + 0.45 * Math.sin(t * 2.3 + i * 0.4))).toFixed(1)}`; $('.wave').setAttribute('d', d); busy = true; }
    raf = busy || now - quiet < 300 ? requestAnimationFrame(frame) : 0; if (!raf) { last = 0; speed = 0; }
  }
  const wake = () => { if (!raf) raf = requestAnimationFrame(frame); };

  // --- Small life: he blinks, looks at things, and does something of his own when you wait ---------------------------
  let hand = null, handAt = 0;
  addEventListener('pointermove', (e) => { hand = { x: e.clientX, y: e.clientY }; handAt = performance.now(); }, { passive: true });
  setInterval(() => {
    if (!him.on || him.held || document.hidden) return; const d = him.on.d; if ('sleep' in d && !day) return; const el = d.look === 'pointer' ? null : [...$$(d.look, him.on.s.el)].filter((e) => e.getClientRects().length).at(-1);
    const near = hand && performance.now() - handAt < 2200, r = el && el.getBoundingClientRect(), to = near && (!el || Math.hypot(hand.x - him.x, hand.y - him.y) < him.size * 1.6) ? hand : r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null;
    if (to) { face.gaze((to.x - him.x) * 0.5, (to.y - him.y) * 0.5); face.warm(near ? mid(0, 1.4 - Math.hypot(hand.x - him.x, hand.y - him.y) / (him.size * 1.6), 1) : 0); } else { face.gaze(); face.warm(0); }
  }, 120);
  setInterval(() => { if (!document.hidden && !him.air) face.blink(); }, 3700);
  setInterval(() => { if (document.hidden || !him.on) return; if ('sleep' in him.on.d && !day) return acts.do('zzz'); if (performance.now() - quiet > 6000 && !him.held && idle++ % 2 === 0) acts.some(); }, 2700);

  // --- What you can touch ---------------------------------------------------------------------------------------------
  face.el.addEventListener('pointerdown', (e) => { if (!host.classList.contains('play')) return; e.preventDefault(); face.el.setPointerCapture(e.pointerId); Object.assign(him, { held: true, far: 0, from: [e.clientX, e.clientY], hand: { x: him.x, y: him.y }, off: [him.x - e.clientX, him.y - e.clientY] }); host.classList.add('held'); face.press(); wake(); });
  face.el.addEventListener('pointermove', (e) => { if (!him.held) return; him.far = Math.max(him.far, Math.hypot(e.clientX - him.from[0], e.clientY - him.from[1])); him.hand = { x: e.clientX + him.off[0], y: e.clientY + him.off[1] }; wake(); });
  const letGo = () => { if (!him.held) return; him.held = false; him.loose = him.far > 6; host.classList.remove('held'); if (him.far > 6) { face.drop(); if (Math.hypot(him.vx, him.vy) > 2600) face.dizzy(); } else if ('sleep' in him.on.d) wakeUp(!day); else { face.joy(0.9); acts.do('hearts'); } wake(); };
  $('.wake').onclick = () => wakeUp(!day);
  { const m = $('.mail-me'); m.href = `mailto:${m.dataset.to}@${m.dataset.at}`; } // put together here, so that the programs that collect addresses from pages do not find it
  for (const t of ['pointerup', 'pointercancel']) face.el.addEventListener(t, letGo);

  const pile = $('.pile'); let was = null;
  pile.addEventListener('pointerdown', (e) => { was = [e.clientX, e.clientY]; spin.held = true; pile.setPointerCapture(e.pointerId); wake(); });
  pile.addEventListener('pointermove', (e) => { if (!spin.held) return; const dz = (e.clientX - was[0]) * -0.35, dx = (e.clientY - was[1]) * -0.25; was = [e.clientX, e.clientY]; spin.z += dz; spin.x = mid(-40, spin.x + dx, 26); spin.vz = dz * 30; spin.vx = dx * 30; wake(); });
  for (const t of ['pointerup', 'pointercancel']) pile.addEventListener(t, () => { spin.held = false; wake(); });

  const head = $('.letter header'), again = (ms) => setTimeout(() => { letter.classList.remove('gone'); Object.assign(letter.style, { opacity: '', transition: '' }); mailed = ''; head.textContent = 'Send this reply'; scenes[6].p = NaN; wake(); }, ms);
  $('.yes').onclick = () => { if (mailed) return; mailed = 'sent'; text.textContent = whole; face.joy(1.2); acts.do('stars'); letter.classList.add('gone'); Object.assign(letter.style, { transform: 'translate3d(0, -120vh, -400px) rotateX(-30deg) rotateY(-20deg)', opacity: 0 }); again(1900); };
  $('.no').onclick = () => { if (mailed) return; mailed = 'no'; face.shake(); head.textContent = 'Fine, it stays here'; again(1900); };

  function choices(box, all, now, pick) { // one pill that slides to what you picked
    const pill = document.createElement('span'); pill.className = 'pill'; box.append(pill); const put = (b) => Object.assign(pill.style, { width: b.offsetWidth + 'px', height: b.offsetHeight + 'px', transform: `translate(${b.offsetLeft}px, ${b.offsetTop}px)` });
    const made = all.map(([v, html, name]) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = html; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', v === now); if (name) b.setAttribute('aria-label', name); b.onclick = () => { made.forEach((x) => x.setAttribute('aria-checked', x === b)); put(b); pick(v); }; box.append(b); return b; });
    const on = () => put(made.find((b) => b.getAttribute('aria-checked') === 'true')); on(); addEventListener('resize', on); document.fonts.ready.then(on);
  }
  const become = (c) => { Object.assign(look, c); face.become({ ...look }); document.documentElement.style.setProperty('--him', BLOB_COLORS[look.color]); };
  choices($('.colors'), Object.entries(BLOB_COLORS).map(([c, hex]) => [c, `<i style="--k:${hex}"></i>`, c]), 'blue', (color) => { become({ color }); face.hop(0.6); });
  choices($('.wears'), [['none', 'Nothing'], ['shades', 'Sunglasses'], ['tache', 'Moustache'], ['beret', 'Beret'], ['bow', 'Bow tie'], ['glasses', 'Glasses'], ['phones', 'Headphones']], 'none', (w) => { const own = w === 'shades' || w === 'tache'; mine = own ? 'none' : w; become({ shades: w === 'shades', tache: w === 'tache' }); wearing(mine); face.mouth('near', 900); });
  for (const [name, says] of [['sneeze', 'Sneeze'], ['juggle', 'Juggle'], ['stretch', 'Stretch'], ['hiccup', 'Hiccup'], ['melt', 'Melt'], ['bubble', 'Blow a bubble'], ['hum', 'Hum'], ['snow', 'Snow']]) { const b = document.createElement('button'); b.type = 'button'; b.textContent = says; b.onclick = () => { quiet = performance.now() + 4000; acts.do(name); }; $('.acts').append(b); }

  addEventListener('scroll', wake, { passive: true }); addEventListener('resize', () => { measure(); wake(); });
  if (still) for (const s of scenes) SHOW[s.name](s.name === 'draw' ? 0.5 : s.name === 'lap' ? 0.6 : 0.5);
  measure(); document.fonts.ready.then(() => { measure(); wake(); }); wake();
  window.blobSite = { him, stops: () => stops, scenes, face, acts, look: become, wear: (w) => { mine = w; wearing(w); } }; // for the console, and for the video
})();
