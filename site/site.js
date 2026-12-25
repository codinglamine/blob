// What moves on the first page: the fluffy Blobs, the little windows, the drawing that stays on the word, the 3D models, his clothes.
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], calm = matchMedia('(prefers-reduced-motion: reduce)').matches, small = innerWidth < 720;
  // A fluffy Blob in a canvas. Without a good graphics card the flat one stands there instead.
  const fluffy = (canvas, set) => {
    try {
      const him = new Fluffy(canvas, { hairs: small ? 30000 : 52000, still: calm, ...set }); canvas.classList.add('on'); let down = null;
      canvas.addEventListener('pointermove', (e) => { if (down) { him.pull(e.clientX - down.x, e.clientY - down.y); down = { x: e.clientX, y: e.clientY, far: down.far + 1 }; } else if (e.pointerType === 'mouse') him.stroke(e.clientX, e.clientY, true); });
      canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, far: 0 }; him.stroke(0, 0, false); if (e.pointerType === 'mouse') canvas.setPointerCapture(e.pointerId); });
      const up = () => { if (down && down.far < 4) him.poke(); down = null; }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', () => { down = null; }); canvas.addEventListener('pointerleave', () => him.stroke(0, 0, false)); return him;
    } catch (e) { console.warn(e.message); const d = document.createElement('div'); d.className = 'fluff on'; d.style.cssText = 'position:absolute;left:50%;top:50%;width:260px;height:260px;transform:translate(-50%,-50%)'; canvas.replaceWith(d); const face = liveBlob(d, { color: 'blue', shape: 'drop', wear: 'none' }, 260); return { wear() {}, dye() {}, look: (x, y) => face.gaze(x * 90, -y * 60), sleep() {}, poke: () => face.hop(1), flat: true }; }
  };
  const him = fluffy($('#him'), { zoom: 0.92 }), model = fluffy($('#model-him'), { zoom: 0.8 }), sleeper = fluffy($('#sleeper'), { zoom: 0.94, ground: false, hairs: small ? 26000 : 42000 });
  sleeper.lamp = 0.74; sleeper.sleep(true); model.wear(['glasses', 'beret']); const crowd = [[him, $('#him')], [model, $('#model-him')], [sleeper, $('#sleeper')]];

  // Everyone looks at your pointer, and the little windows move a bit, the near ones more.
  const wins = $$('.win').map((el) => ({ el, deep: +el.dataset.deep, x: 0, y: 0 })), stage = $('#stage'); let aim = [0, 0], raf = 0;
  const drift = () => { raf = 0; let more = false; for (const w of wins) { const tx = -aim[0] * 16 * w.deep, ty = aim[1] * 11 * w.deep; w.x += (tx - w.x) * 0.09; w.y += (ty - w.y) * 0.09; if (Math.abs(tx - w.x) + Math.abs(ty - w.y) > 0.1) more = true; w.el.style.setProperty('--x', w.x.toFixed(2) + 'px'); w.el.style.setProperty('--y', w.y.toFixed(2) + 'px'); } if (more) raf = requestAnimationFrame(drift); };
  addEventListener('pointermove', (e) => { for (const [who, el] of crowd) { const b = (el.isConnected ? el : document.body).getBoundingClientRect(); if (b.bottom > 0 && b.top < innerHeight) who.look((e.clientX - b.left - b.width / 2) / (innerWidth * 0.36), -(e.clientY - b.top - b.height * 0.48) / (innerHeight * 0.5)); } if (!calm && stage.getBoundingClientRect().bottom > 0) { aim = [(e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2]; if (!raf) raf = requestAnimationFrame(drift); } }, { passive: true });
  if (small && !calm) setInterval(() => him.look(Math.random() * 1.6 - 0.8, Math.random() * 0.8 - 0.4), 2600);

  // The drawing on the page. It is laid over the text once, and scrolls with it, as in the app.
  const paper = $('#paper'), ink = $('.ink', paper), note = $('.note', paper);
  const lay = () => {
    const o = paper.getBoundingClientRect(), top = paper.scrollTop, at = (r) => ({ x1: r.left - o.left, x2: r.right - o.left, y1: r.top - o.top + top, y2: r.bottom - o.top + top }); ink.replaceChildren(); ink.setAttribute('height', $('article', paper).offsetHeight);
    $$('[data-ink]', paper).forEach((w, n) => { const lines = [...w.getClientRects()].map(at), many = w.dataset.ink === 'loop' ? [lines.reduce((a, b) => (b.x2 - b.x1 > a.x2 - a.x1 ? b : a))] : lines; for (const box of many) { const p = svg('path', { d: pen(w.dataset.ink === 'loop' ? loop(box) : under({ ...box, y2: box.y2 - 4 }), w.dataset.ink === 'loop' ? 4.5 : 5), fill: w.dataset.c }); ink.append(p); if (!n) { const beside = box.x2 + 26 + note.offsetWidth < o.width - 16; note.style.left = (beside ? box.x2 + 26 : box.x1) + 'px'; note.style.top = (beside ? (box.y1 + box.y2 - note.offsetHeight) / 2 : box.y2 + 18) + 'px'; } } });
  }; document.fonts.ready.then(lay); new ResizeObserver(lay).observe(paper);

  // The models on the whiteboard. The app draws them with the same code; Claude wrote the lamp and the molecule.
  const THINGS = {
    lamp: ['Small desk lamp', ['cylinder 60 10 at 20 0 5 @grey | base', 'cylinder 5 140 at 0 0 79.8 @blue | post', 'ball 7 at 0 0 145 @blue | joint', 'cylinder 4 45 at 22.5 0 145 turn 0 90 0 @blue | arm', 'turned 30,0 10,40 0,40 0,37 8,37 27.5,0 at 45 0 105 @yellow | shade']],
    water: ['Water molecule H₂O', ['ball 30 at 0 0 30 @red | oxygen', 'ball 18 at 75.9 58.8 30 @blue | hydrogen right', 'ball 18 at -75.9 58.8 30 @blue | hydrogen left', 'cylinder 6 90 at 37.95 29.4 30 turn 90 0 -52.25 @grey | bond right', 'cylinder 6 90 at -37.95 29.4 30 turn 90 0 52.25 @grey | bond left']],
    stand: ['Phone stand', ['plate 80 90 6 hole -28 34 3 hole 28 34 3 at 0 0 3 @blue | base', 'box 80 6 80 at 0 14 44 turn -14 0 0 @blue | back', 'box 80 5 14 at 0 -30 12.9 @yellow | lip', 'shape 5 0,0 34,0 0,56 at -40 17 6 turn 90 0 90 @grey | left rib', 'shape 5 0,0 34,0 0,56 at 35 17 6 turn 90 0 90 @grey | right rib']] };
  let shown = null; const put = (name) => { const [title, rows] = THINGS[name], m = new Model(title); $('#model').replaceChildren(m.el); if (shown) shown.end(); shown = m; m.still = calm; $('#what').textContent = title; for (const r of rows) { const [a, label] = r.split('|').map((x) => x.trim()), col = (a.match(/@(\w+)/) || [])[1]; try { m.add(solidOf(a.replace(/\s*@\w+/, '')), label, col); } catch (e) { console.warn(r, e.message); } }
    const c = m.canvas; c.addEventListener('wheel', (e) => e.stopImmediatePropagation(), true); $('.stl', m.el).onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([stl(m.parts.map((p) => p.solid), title)], { type: 'model/stl' })); a.download = title.toLowerCase().replace(/[^a-z]+/g, '-') + '.stl'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }; };
  const press = (group, b) => $$('button', group).forEach((x) => x.setAttribute('aria-pressed', x === b)), three = $('#three'), first = new IntersectionObserver(([e]) => { if (e.isIntersecting) { first.disconnect(); try { put('lamp'); } catch { $('.board').remove(); } } }, { rootMargin: '300px' }); first.observe(three);
  $('.picks', three).addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { press(b.parentElement, b); put(b.dataset.m); } });

  $('#mail').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) $('output', $('#mail')).textContent = b.dataset.say; });

  // His clothes. Glasses and sunglasses don't go together, the rest does.
  const FUR = { blue: ['#2f7bff', '#86bcff'], pink: ['#ff5c98', '#ffb0cc'], green: ['#1fa86a', '#8be0b2'], purple: ['#7a5cf5', '#c0b0ff'] }, wear = $('#wear'), look = { color: 'blue', shape: 'drop', wear: 'none' }; let flat = null;
  const on = () => $$('button', wear).filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.dataset.w), dress = () => { model.wear(on()); if (flat) { flat.become({ ...look, shades: on().includes('shades') }); flat.dress(on().filter((w) => w !== 'shades')); } };
  wear.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const now = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', now); if (now && /glasses|shades/.test(b.dataset.w)) $(`[data-w="${b.dataset.w === 'shades' ? 'glasses' : 'shades'}"]`, wear).setAttribute('aria-pressed', false); dress(); });
  $('#fur').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; press(b.parentElement, b); look.color = b.dataset.c; model.dye(...FUR[b.dataset.c]); dress(); });
  $('.looks').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; press(b.parentElement, b); const f = b.dataset.look === 'flat'; $('#flat').hidden = !f; $('#model-him').style.visibility = f ? 'hidden' : ''; if (f && !flat) { flat = liveBlob($('#flat'), { ...look }, 240); flat.el.style.pointerEvents = 'auto'; flat.el.addEventListener('click', () => flat.hop(1)); setInterval(() => { if (!document.hidden) flat.blink(); }, 3700); } dress(); });

  const wake = $('#wake'), nap = () => { sleeper.sleep(!sleeper.asleep); wake.textContent = sleeper.asleep ? 'Wake him up' : 'Let him sleep'; }; wake.addEventListener('click', nap);
  const bar = $('.bar'), dark = () => bar.classList.toggle('dark', $('.night').getBoundingClientRect().top < 50); addEventListener('scroll', dark, { passive: true }); dark();
  $$('.mail-me').forEach((a) => { a.href = `mailto:${a.dataset.to}@${a.dataset.at}`; });
})();
