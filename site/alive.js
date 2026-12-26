// What comes alive on the page. The fluffy one falls onto his panel; the small Blob from the app goes down the page with you and sits on
// whatever you are looking at; the drawing and the mail happen in front of you instead of being there already. Less motion asked for: all of it just stands there.
function comeAlive({ him, model, sleeper, draw }) {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], calm = matchMedia('(prefers-reduced-motion: reduce)').matches, small = innerWidth < 720, wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const seen = (el, how, f) => { const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { o.disconnect(); f(); } }, { threshold: how }); o.observe(el); };
  if (calm) { document.documentElement.classList.remove('js'); draw(); return; }

  // --- Up here: he sits on the picture and watches the rock go down ------------------------------------------------
  // Left alone, he gets a little sleepy.
  const ball = $('#him'); if (ball && scrollY < 120) { // he comes in the way the rock in his film goes down: faster and faster
    const high = ball.getBoundingClientRect().bottom + 40, X = 'translateX(-50%)'; ball.style.visibility = 'hidden';
    requestAnimationFrame(() => requestAnimationFrame(() => { ball.style.visibility = ''; ball.animate([{ transform: `${X} translateY(${-high}px)`, easing: 'cubic-bezier(.55, .085, .68, .53)' }, { transform: X }], { duration: 300 + high * 0.42 }).onfinish = () => { him.poke(); him.hop(0.55); $('#fall').animate([{ transform: 'none' }, { transform: 'translateY(9px)', offset: 0.3 }, { transform: 'translateY(-3px)', offset: 0.65 }, { transform: 'none' }], { duration: 420, easing: 'ease-out' }); }; }));
  }
  const top = $('#fall video'); let hand = 0, bored = 0, was = 0;
  if (top) top.addEventListener('timeupdate', () => { const t = top.currentTime; if (t < was) { him.hop(0.7); him.glad(900); } was = t; if (scrollY < innerHeight * 0.7 && !hand) him.look(-0.15, -0.85); });
  const awake = () => { clearTimeout(bored); bored = setTimeout(() => { him.yawn(); model.yawn(); awake(); }, 11000); }; addEventListener('pointermove', () => { clearTimeout(hand); hand = setTimeout(() => { hand = 0; }, 2500); awake(); }, { passive: true }); addEventListener('scroll', awake, { passive: true }); awake();

  // --- The films: how far they are, and which step you are looking at --------------------------------------------------
  for (const f of $$('.film')) {
    const v = $('video', f), ring = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), c = ring.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'circle')); ring.setAttribute('class', 'ring'); for (const [k, x] of [['cx', 22], ['cy', 22], ['r', 20], ['pathLength', 1]]) c.setAttribute(k, x); $('.hold', f).append(ring);
    const steps = $$('[data-from]', f.parentElement), from = steps.map((s) => +s.dataset.from); if (steps.length) steps[0].parentElement.classList.add('steps');
    v.addEventListener('timeupdate', () => { const t = v.currentTime, all = v.duration || 1; ring.style.setProperty('--at', t / all); steps.forEach((s, i) => { const end = from[i + 1] ?? all; s.classList.toggle('now', t >= from[i] && t < end); s.style.setProperty('--at', Math.max(0, Math.min(1, (t - from[i]) / (end - from[i])))); }); });
  }

  // --- The mail, in front of you ----------------------------------------------------------------------------------
  const mail = $('#mail'); let writes = false;
  let n = 0; for (const p of $$(':scope > p', mail)) { const words = p.textContent.split(' '); p.setAttribute('aria-label', p.textContent); p.replaceChildren(...words.flatMap((w) => { const s = document.createElement('span'); s.textContent = w; s.style.setProperty('--n', n++); s.setAttribute('aria-hidden', true); return [s, ' ']; })); } mail.style.setProperty('--all', n);
  seen(mail, 0.5, async () => { writes = true; mail.classList.add('in'); const t = setInterval(() => mate.face.talk(), 210); await wait(n * 42 + 300); clearInterval(t); writes = false; mate.look($('.yes', mail)); mate.face.mouth('near', 1200); });

  // You send it, and it goes; you don't, and he shakes his head. It comes back, for it was an example.
  mail.addEventListener('click', async (e) => {
    const b = e.target.closest('.yes button'); if (!b || !mail.classList.contains('in')) return; const goes = !b.classList.contains('quiet');
    if (!goes) { mail.animate([0, -7, 6, -4, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 300, easing: 'ease-out' }); for (const x of [-70, 70, -50, 0]) { mate.face.gaze(x, 0); await wait(130); } return mate.face.gaze(); }
    mate.face.gaze(80, -60); mate.face.joy(1, 1300); await mail.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(10px) scale(.96)', opacity: 1, offset: 0.25 }, { transform: 'translate(42%, -70%) rotate(9deg) scale(.45)', opacity: 0 }], { duration: 560, easing: 'cubic-bezier(.5, 0, .75, .4)', fill: 'forwards' }).finished; await wait(420);
    mail.getAnimations().forEach((a) => { if (!a.animationName) a.cancel(); }); mail.animate([{ transform: 'translateY(16px) scale(.98)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 280, easing: 'cubic-bezier(.22, 1, .36, 1)' });
  });

  // --- What you choose, he feels -------------------------------------------------------------------------------------
  for (const q of ['#wear', '#fur']) $(q).addEventListener('click', (e) => { if (e.target.closest('button')) { model.hop(0.5); model.glad(900); } });
  $('#three .picks').addEventListener('click', (e) => { if (e.target.closest('button')) $('#model').animate([{ opacity: 0, transform: 'scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.22, 1, .36, 1)' }); });
  for (const s of $$('.calls')) seen(s, 1, () => s.classList.add('in'));

  // --- Asleep on his hill -----------------------------------------------------------------------------------------
  const night = $('.night'); for (let i = 0; i < 3; i++) { const z = document.createElement('i'); z.className = 'z'; z.textContent = 'z'; z.style.setProperty('--n', i); z.setAttribute('aria-hidden', true); night.append(z); } const naps = () => night.classList.toggle('sleeps', !!sleeper.asleep); naps(); $('#wake').addEventListener('click', () => setTimeout(naps)); $('#sleeper').addEventListener('click', () => { if (sleeper.asleep) $('#wake').click(); });

  // --- The one that comes along ------------------------------------------------------------------------------------
  // Where he sits: on what, how far along its edge, what he wears there, and what he watches.
  const beside = innerWidth > 960, SPOTS = [['#point', 0.93, 'none', '#point video'], ['#turn', 0.1, 'none', '#turn video'], ['#work', beside ? 0.5 : 0.1, 'glasses', '#work video'], ['#three .board', 0.86, 'glasses'], ['#paper', 0.84, 'none'], ['#mail', 0.86, 'none'], ['.row', 0.92, 'none', '.row figure:nth-child(2)'], ['.can', 0.9, 'none'], ['.updates .cards', beside ? 0.5 : 0.8, 'none'], ['.facts dl', 0.9, 'none']].map(([q, x, wear, sees]) => ({ el: $(q), q, x, wear, sees })).filter((s) => s.el), size = small ? 58 : 86;
  const el = document.createElement('div'); el.className = 'mate'; el.style.cssText = `width:${size}px;height:${size}px`; el.setAttribute('aria-hidden', true); document.body.append(el);
  const face = liveBlob(el, { color: 'blue', shape: 'drop', wear: 'none' }, size), acts = blobActs(face, { color: 'blue' }), mate = { face, look: (t) => { const a = el.getBoundingClientRect(), b = t.getBoundingClientRect(); face.gaze(b.left + b.width / 2 - a.left - size / 2, b.top + b.height / 2 - a.top - size / 2); } }; let on = null, at = null, way = null, drawn = false;
  const place = (s) => { const b = s.el.getBoundingClientRect(); return [b.left + scrollX + b.width * s.x - size / 2, b.top + scrollY - size * 0.86]; };
  const pick = () => { let best = null; for (const s of SPOTS) { const b = s.el.getBoundingClientRect(); if (b.top < innerHeight * 0.66 && b.top > -innerHeight * 0.35 && b.bottom > 120) best = s; } return best; };
  function go(s) {
    on = s; if (way) way.cancel(); if (!s) { const [x, y] = at || [0, 0]; way = el.animate([{ transform: `translate(${x}px, ${y}px)`, opacity: 1 }, { transform: `translate(${x}px, ${y - 26}px) scale(1.04)`, offset: 0.35, opacity: 1 }, { transform: `translate(${x}px, ${y + 70}px) scale(.7)`, opacity: 0 }], { duration: 380, easing: 'ease-in', fill: 'both' }); at = null; return; }
    const to = place(s), top = scrollY - size * 1.4, from = at && at[1] > top ? at : [Math.max(8, Math.min(innerWidth - size - 20, to[0] + (s.x > 0.5 ? -innerWidth * 0.3 : innerWidth * 0.3))), top], far = Math.hypot(to[0] - from[0], to[1] - from[1]), up = Math.max(60, Math.min(190, far * 0.2)), rolls = far > 420 ? (to[0] > from[0] ? 1 : -1) * 360 : 0, N = 18, frames = [];
    for (let i = 0; i <= N; i++) { const t = i / N, e = t * t * (3 - 2 * t), y = from[1] + (to[1] - from[1]) * t * t - Math.sin(Math.PI * t) * up * (1 - t * 0.4); frames.push({ transform: `translate(${from[0] + (to[0] - from[0]) * e}px, ${y}px) rotate(${rolls * e}deg)`, opacity: 1 }); }
    at = to; face.gaze(to[0] - from[0], 60); face.mouth('oh', 700); way = el.animate(frames, { duration: Math.min(980, 460 + far * 0.42), easing: 'linear', fill: 'both' });
    way.onfinish = () => { if (on !== s) return; face.press(); face.dress(s.wear === 'none' ? [] : [s.wear]); face.gaze(); if (s.sees) mate.look($(s.sees)); if (s.q === '#paper' && !drawn) { drawn = true; mate.look($('[data-ink]')); draw(); } else if (s.q === '.facts dl') acts.do('peek'); };
  }
  let soon = 0; const check = () => { soon = 0; const s = pick(); if (s !== on) go(s); }; addEventListener('scroll', () => { if (!soon) soon = setTimeout(check, 90); }, { passive: true }); addEventListener('resize', () => { if (on) { at = place(on); if (way) way.cancel(); way = el.animate([{ transform: `translate(${at[0]}px, ${at[1]}px)`, opacity: 1 }], { duration: 1, fill: 'both' }); } });
  document.fonts.ready.then(check); seen($('#paper'), 0.4, () => setTimeout(() => { if (!drawn) { drawn = true; draw(); } }, 1600)); // should he be somewhere else, it is drawn all the same
  el.addEventListener('click', () => { face.hop(1); acts.some(); }); setInterval(() => { if (!document.hidden && on) { face.blink(); if (Math.random() < 0.3 && !writes) acts.some(); } }, 3900);
  // You point at something he can do: he looks at it, and puts on what goes with it.
  const FOR = { talk: 'headset', board: 'glasses', learn: 'glasses', news: 'glasses', bell: 'phones', screen: 'cap' }; $$('.can li').forEach((li) => li.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'mouse' || !on || on.q !== '.can') return; const w = FOR[$('svg', li).dataset.i]; face.dress(w ? [w] : []); face.hop(0.45); mate.look(li); }));
  let last = 0; addEventListener('pointermove', (e) => { if (!on || writes || e.timeStamp - last < 60) return; last = e.timeStamp; const b = el.getBoundingClientRect(); face.gaze(e.clientX - b.left - size / 2, e.clientY - b.top - size / 2); }, { passive: true });
}
