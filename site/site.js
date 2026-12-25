// What moves on the first page: the fluffy Blobs, the films, the drawing that stays on the word, the 3D models, his clothes.
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], calm = matchMedia('(prefers-reduced-motion: reduce)').matches, small = innerWidth < 720;
  // A fluffy Blob in a canvas. Without a good graphics card the flat one stands there instead.
  const fluffy = (canvas, set) => {
    try {
      const him = new Fluffy(canvas, { hairs: small ? 30000 : 52000, still: calm, ...set }); canvas.classList.add('on'); let down = null;
      canvas.addEventListener('pointermove', (e) => { if (down) { him.pull(e.clientX - down.x, e.clientY - down.y); down = { x: e.clientX, y: e.clientY, far: down.far + 1 }; } else if (e.pointerType === 'mouse') him.stroke(e.clientX, e.clientY, true); });
      canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, far: 0 }; him.stroke(0, 0, false); if (e.pointerType === 'mouse') canvas.setPointerCapture(e.pointerId); });
      const up = () => { if (down && down.far < 4) him.poke(); down = null; }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', () => { down = null; }); canvas.addEventListener('pointerleave', () => him.stroke(0, 0, false)); return him;
    } catch (e) { console.warn(e.message); const d = document.createElement('div'); d.className = 'fluff on'; d.style.cssText = 'position:absolute;left:50%;top:50%;width:260px;height:260px;transform:translate(-50%,-50%)'; canvas.replaceWith(d); const face = liveBlob(d, { color: 'blue', shape: 'drop', wear: 'none' }, 260); return { wear() {}, dye() {}, say() {}, hop: () => face.hop(1), glad: () => face.joy(1, 900), yawn: () => face.yawn(), look: (x, y) => face.gaze(x * 90, -y * 60), sleep() {}, poke: () => face.hop(1), flat: true }; }
  };
  const him = fluffy($('#him'), { zoom: 0.92 }), model = fluffy($('#model-him'), { zoom: 0.8 }), sleeper = fluffy($('#sleeper'), { zoom: 0.94, ground: false, hairs: small ? 26000 : 42000 });
  sleeper.lamp = 0.74; sleeper.sleep(true); model.wear(['glasses', 'beret']); const crowd = [[him, $('#him')], [model, $('#model-him')], [sleeper, $('#sleeper')]];

  // Everyone looks at your pointer.
  addEventListener('pointermove', (e) => { for (const [who, el] of crowd) { const b = (el.isConnected ? el : document.body).getBoundingClientRect(); if (b.bottom > 0 && b.top < innerHeight) who.look((e.clientX - b.left - b.width / 2) / (innerWidth * 0.36), -(e.clientY - b.top - b.height * 0.48) / (innerHeight * 0.5)); } }, { passive: true });

  // The films play while you can see them, and stop when you say so. Who asked for less motion gets the first picture, with a button.
  for (const f of $$('.film')) {
    const v = $('video', f), b = $('.hold', f); let held = calm, near = false;
    const told = () => { f.classList.toggle('held', held); b.setAttribute('aria-label', held ? 'Play the film' : 'Pause the film'); }, run = () => { if (near && !held) v.play().catch(() => {}); else v.pause(); }; told();
    new IntersectionObserver(([e]) => { near = e.isIntersecting; run(); }, { threshold: 0.25 }).observe(v); b.addEventListener('click', () => { held = !held; told(); run(); });
  }

  // The drawing on the page. It is laid over the text once, and scrolls with it, as in the app.
  const paper = $('#paper'), ink = $('.ink', paper), note = $('.note', paper);
  let drawn = false; const lay = (now) => { if (now === true) drawn = true; if (!drawn) return;
    const o = paper.getBoundingClientRect(), top = paper.scrollTop, at = (r) => ({ x1: r.left - o.left, x2: r.right - o.left, y1: r.top - o.top + top, y2: r.bottom - o.top + top }); ink.replaceChildren(); ink.setAttribute('height', $('article', paper).offsetHeight);
    $$('[data-ink]', paper).forEach((w, n) => { const lines = [...w.getClientRects()].map(at), many = w.dataset.ink === 'loop' ? [lines.reduce((a, b) => (b.x2 - b.x1 > a.x2 - a.x1 ? b : a))] : lines; for (const box of many) { const way = w.dataset.ink === 'loop' ? loop(box) : under({ ...box, y2: box.y2 - 4 }), id = `m${n}-${ink.childElementCount}`, m = svg('mask', { id, maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: o.width, height: $('article', paper).offsetHeight }), hand = svg('path', { class: now === true ? 'hand' : 'hand past', d: line(way), pathLength: 1 }); hand.style.setProperty('--late', (n * 900 + ink.childElementCount * 60) + 'ms'); m.append(hand); ink.append(m); const p = svg('path', { mask: `url(#${id})`, d: pen(way, w.dataset.ink === 'loop' ? 4.5 : 5), fill: w.dataset.c }); ink.append(p); if (!n) { const beside = box.x2 + 26 + note.offsetWidth < o.width - 16; note.style.left = (beside ? box.x2 + 26 : box.x1) + 'px'; note.style.top = (beside ? (box.y1 + box.y2 - note.offsetHeight) / 2 : box.y2 + 18) + 'px'; } } });
    note.classList.add('in'); }; new ResizeObserver(() => lay()).observe(paper);

  // The models on the whiteboard (things.js). The app draws them with the same code.
  let shown = null; const put = (name) => { const [title, rows, sky] = THINGS[name], m = new Model(title); $('.board').dataset.sky = sky; $('#model').replaceChildren(m.el); if (shown) shown.end(); shown = m; m.still = calm; $('#what').textContent = title; const parts = new Map(); for (const r of rows) { const [a, label] = r.split('|').map((x) => x.trim()), col = (a.match(/@(\w+)/) || [])[1]; try { const o = solidOf(a.replace(/\s*@\w+/, '')), was = parts.get(label + col) || { label, col, pos: [], nor: [] }; was.pos.push(o.pos); was.nor.push(o.nor); parts.set(label + col, was); } catch (e) { console.warn(r, e.message); } } const all = (list) => { const o = new Float32Array(list.reduce((k, x) => k + x.length, 0)); let k = 0; for (const x of list) { o.set(x, k); k += x.length; } return o; }; for (const q of parts.values()) m.add({ pos: all(q.pos), nor: all(q.nor) }, q.label, q.col);
    const c = m.canvas; c.addEventListener('wheel', (e) => e.stopImmediatePropagation(), true); $('.stl', m.el).onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([stl(m.parts.map((p) => p.solid), title)], { type: 'model/stl' })); a.download = title.toLowerCase().replace(/[^a-z]+/g, '-') + '.stl'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }; };
  const press = (group, b) => $$('button', group).forEach((x) => x.setAttribute('aria-pressed', x === b)), three = $('#three'), first = new IntersectionObserver(([e]) => { if (e.isIntersecting) { first.disconnect(); try { put('planets'); } catch { $('.board').remove(); } } }, { rootMargin: '300px' }); first.observe(three);
  $('.picks', three).addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { press(b.parentElement, b); put(b.dataset.m); } });

  $('#mail').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) $('output', $('#mail')).textContent = b.dataset.say; });

  // His clothes. Glasses and sunglasses don't go together, the rest does.
  const FUR = { blue: ['#2f7bff', '#86bcff'], pink: ['#ff5c98', '#ffb0cc'], green: ['#1fa86a', '#8be0b2'], purple: ['#7a5cf5', '#c0b0ff'] }, wear = $('#wear'), look = { color: 'blue', shape: 'drop', wear: 'none' }; let flat = null;
  const on = () => $$('button', wear).filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.dataset.w), dress = () => { model.wear(on()); if (flat) { flat.become({ ...look, shades: on().includes('shades') }); flat.dress(on().filter((w) => w !== 'shades')); } };
  wear.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const now = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', now); if (now && /glasses|shades/.test(b.dataset.w)) $(`[data-w="${b.dataset.w === 'shades' ? 'glasses' : 'shades'}"]`, wear).setAttribute('aria-pressed', false); dress(); });
  $('#fur').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; press(b.parentElement, b); look.color = b.dataset.c; model.dye(...FUR[b.dataset.c]); dress(); });
  $('.looks').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; press(b.parentElement, b); const f = b.dataset.look === 'flat'; $('#flat').hidden = !f; $('#model-him').style.visibility = f ? 'hidden' : ''; if (f && !flat) { flat = liveBlob($('#flat'), { ...look }, 240); flat.el.style.pointerEvents = 'auto'; flat.el.addEventListener('click', () => flat.hop(1)); setInterval(() => { if (!document.hidden) flat.blink(); }, 3700); } dress(); });

  comeAlive({ him, model, sleeper, draw: () => document.fonts.ready.then(() => lay(true)) });
  const wake = $('#wake'), nap = () => { sleeper.sleep(!sleeper.asleep); wake.textContent = sleeper.asleep ? 'Wake him up' : 'Let him sleep'; }; wake.addEventListener('click', nap);
  const bar = $('.bar'), up = () => bar.classList.toggle('up', scrollY > 24); addEventListener('scroll', up, { passive: true }); up();
  // The updates without a picture of their own have him on them, in what he wore that day.
  for (const el of $$('.card .face')) { const w = el.dataset.wear, face = liveBlob(el, { color: 'blue', shape: 'drop', wear: 'none', shades: w === 'shades' }, el.clientWidth || 200); if (w !== 'none' && w !== 'shades') face.dress([w]); el.closest('.card').addEventListener('pointerenter', () => face.hop(0.7)); }
  $$('.mail-me').forEach((a) => { a.href = `mailto:${a.dataset.to}@${a.dataset.at}`; });
})();
