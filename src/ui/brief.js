// Your morning brief as a list: what to start with, today, what needs you, what is coming. A press ticks something off, in Ridge
// and in Todoist too. Blob can read it to you or talk about it, and what it is talking about right then is lit.
// kind: 'brief', or 'mail' for your mail, where a press opens it in Gmail.
function briefList(box, foot, send, kind = 'brief') {
  const post = kind === 'mail';
  const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const button = (cls, text, does) => { const b = make('button', cls, text); b.type = 'button'; b.onclick = does; return b; };
  const drawing = (d) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.innerHTML = d; return s; };
  const TINTS = { first: 'yellow', start: 'yellow', today: 'red', needs: 'blue', coming: 'purple', offers: 'green' }, ring = ringOf(), day = make('div', 'daycard'), about = make('div'), head = make('b'), under = make('small'); about.append(head, under); day.dataset.tint = post ? 'blue' : 'yellow'; day.append(post ? tileOf('mail') : ring, about);
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), known = new Map(); let shape = '', lit = 0, over = null;
  // --- Under the list: two things to press, or the words while you talk to each other ----------------------
  const read = button('btn', '', () => send(kind + '-read')), talk = button('btn', '', () => send(kind + '-talk')), line = make('p'), stop = button('round on', '', () => send(kind + '-read')), asks = make('div', 'asks_'), says = make('div', 'says_');
  read.append(iconOf('read'), make('span', '', post ? 'Go through it' : 'Read it to me'));
  talk.append(iconOf('talk'), make('span', '', post ? 'Talk about it' : 'Talk it through'));
  stop.append(iconOf('stop')); stop.title = 'Stop'; stop.setAttribute('aria-label', 'Stop'); line.setAttribute('aria-live', 'polite');
  asks.append(read, talk); says.append(line, stop); foot.replaceChildren(asks, says);
  // --- The list ----------------------------------------------------------------------------------------------
  const light = () => { for (const [, r] of known) r.main.classList.toggle('hot', over ? r === over : !!lit && r.n === lit); };
  box.addEventListener('pointerleave', () => { over = null; light(); });
  function row(x) {
    const r = { face: x.in === 'mail' || x.in === 'advert' ? faceFor(x.title) : null, wrap: make('div', 'bit'), main: make(x.tick || x.open ? 'button' : 'div', 'do'), text: make('span'), title: make('b'), about: make('em'), note: make('small'), time: make('time') };
    if (x.tick) { r.main.type = 'button'; r.main.setAttribute('role', 'checkbox'); const i = make('i'); i.append(drawing('<path d="m5 12.500 4.500 4.500L19 7.500"/>')); r.main.append(i); r.main.onclick = () => send(kind + '-tick', r.id); }
    if (x.open) { r.main.type = 'button'; r.main.title = 'Open in Gmail'; r.main.onclick = () => send(kind + '-open', r.id); }
    r.text.append(r.title, ...(x.about ? [r.about] : []), r.note); r.main.append(...(r.face ? [r.face] : []), r.text, r.time); r.wrap.append(r.main); if (TINTS[x.in]) r.wrap.dataset.tint = TINTS[x.in]; r.wrap.onpointerenter = () => { over = r; light(); };
    if (x.tick || x.in === 'offers' || x.in === 'mail') { const h = button('btn help', x.in === 'offers' ? 'Do it' : post ? 'Reply' : 'Help me', () => send(kind + '-help', r.id)); h.setAttribute('aria-label', `${h.textContent}: ${x.title}`); r.wrap.append(h); }
    r.wrap.classList.add(x.in); return r;
  }
  function draw(b) {
    if (b.none) { if (shape !== 'none') { shape = 'none'; known.clear(); const p = make('div', 'none', post ? 'I haven’t looked at your mail yet.' : 'Your brief lives in Ridge, and I can’t reach it now. Open Ridge and look again.'), a = button('btn', post ? 'Look now' : 'Look again', () => send(kind + '-again')); const w = make('div', 'again_'); w.append(a); box.replaceChildren(p, w); } foot.hidden = true; return; }
    const key = JSON.stringify([b.name, b.old, b.one, b.parts]); foot.hidden = false; if (key === shape) return; shape = key;
    const out = [], was = new Set(known.keys());
    const rows = b.parts.flatMap((p) => p.rows), ticks = rows.filter((x) => x.tick), done = ticks.filter((x) => x.done).length, late = b.old ? ' Today’s isn’t there yet.' : ''; head.textContent = b.one || b.name; under.textContent = b.one ? (b.name || '') + (late ? `.${late}` : '') : post ? '' : late.trim(); under.hidden = !under.textContent; ring.set(done, ticks.length); ring.hidden = !ticks.length; if (head.textContent) out.push(day); // the day, and how much of it is done
    for (const p of b.parts) { out.push(make('h2', '', p.name)); for (const x of p.rows) {
      const k = x.in + (post ? x.id : x.title); let r = known.get(k); was.delete(k); if (!r) known.set(k, r = row(x)); Object.assign(r, { id: x.id, n: x.n });
      r.title.textContent = x.title; r.about.textContent = x.about || ''; r.main.classList.toggle('unread', !!x.unread); r.note.textContent = x.note; r.note.hidden = !x.note; r.time.textContent = x.time; r.main.classList.toggle('done', !!x.done); r.main.classList.toggle('late', !!x.late); if (x.tick) r.main.setAttribute('aria-checked', x.done); out.push(r.wrap);
    } }
    for (const k of was) known.delete(k); box.replaceChildren(...out); light();
  }
  function now(b) { // what is being said, and about which one
    const said = b.line ? b.line.text : ''; foot.classList.toggle('talks', !!b.talks); foot.classList.toggle('trouble', !b.talks && !!said); line.classList.toggle('you', !!b.line && b.line.who === 'you'); line.classList.toggle('wait', !!b.line && !!b.line.wait);
    if (line.textContent !== said) { line.textContent = said; if (said && !calm.matches && b.line.who !== 'you') line.animate([{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: 180, easing: 'ease-out' }); line.scrollTop = line.scrollHeight * (b.line && b.line.who === 'you' ? 1 : 0); }
    if (lit === (b.lit || 0)) return; lit = b.lit || 0; light();
    const r = lit && [...known.values()].find((x) => x.n === lit); if (r) r.wrap.scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' });
  }
  return { draw(b) { draw(b); now(b); }, now };
}
