// The helpers: what each one is doing, how far it is, and what came out of it. A press on one opens it.
function crewList(box, send, markdown, grew, runner) {
  const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }, button = (cls, text, does) => { const b = make('button', cls, text); b.type = 'button'; b.onclick = (e) => { e.stopPropagation(); does(b); }; return b; };
  const rows = new Map(); let opened = '', clock = 0, last = [];
  const long = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min`; }, busy = (h) => h.state === 'works' || h.state === 'waits';
  const side = (h) => (h.state === 'waits' ? 'Waits' : h.state === 'works' ? long(Date.now() - h.begun) : h.state === 'done' ? long(h.ended - (h.begun || h.since)) : h.state === 'stuck' ? 'Didn’t work' : 'Stopped');
  const under = (h) => (h.state === 'waits' ? 'Starts when one of the others is done' : h.state === 'works' ? h.now : h.state === 'done' ? h.head : h.why || 'It was stopped.');
  function row(h) {
    const k = kindOf(h.name, (h.from || []).join(' '), h.task), r = { el: make('section', 'mate'), top: make('button', 'top'), far: make('div', 'far'), fill: make('i'), run: make('span', 'run'), name: make('b'), time: make('time'), now: make('p'), bar: make('div', 'bar'), more: make('div', 'more'), foot: make('div', 'yn'), sheet: make('button', 'made') };
    r.top.type = 'button'; r.top.onclick = () => { opened = opened === h.id ? '' : h.id; draw(last); }; r.el.dataset.tint = k.tint; r.top.append(tileOf(k.icon), r.name, r.time, r.now); r.bar.setAttribute('role', 'progressbar'); r.bar.append(r.fill, r.run); r.run.innerHTML = runner(k.tint); r.sheet.type = 'button'; r.sheet.onclick = () => send('crew-open', h.id); r.el.append(r.top, r.bar, r.far, r.sheet, r.more, r.foot); return r;
  }
  function fill(r, h) {
    const open = opened === h.id, key = JSON.stringify([open, h.state, h.now, h.at, h.plan, h.steps.length, h.text.length, !!h.does]); r.time.textContent = side(h); if (r.key === key) return; r.key = key;
    r.el.className = `mate ${h.state}${open ? ' open' : ''}`; // the colour stays, the rest follows what it does
    r.name.textContent = h.name; r.now.textContent = under(h); r.top.setAttribute('aria-expanded', open);
    const n = h.plan.length, at = h.state === 'done' ? n : h.at - 1; r.bar.hidden = r.far.hidden = h.state !== 'works'; r.bar.setAttribute('aria-valuemax', n || 1); r.bar.setAttribute('aria-valuenow', Math.max(0, at)); r.bar.style.setProperty('--part', n ? Math.min(0.96, (Math.max(0, at) + 0.5) / n) : 0.08); r.far.replaceChildren(make('span', '', n ? `Step ${Math.max(1, Math.min(n, h.at))} of ${n}` : 'Making a plan'), make('span', '', n && at + 1 < n ? `Then: ${h.plan[at + 1]}` : ''));
    const plan = busy(h) && n ? h.plan.map((t, i) => make('li', i < at ? 'full' : i === at ? 'here' : '', t)) : [], steps = h.steps.map((s) => make('li', '', s.t)), list = (cls, l) => { const u = make('ul', cls); u.append(...l); return u; };
    r.more.hidden = !open; r.more.replaceChildren(...(!open ? [] : h.state === 'done' ? [Object.assign(make('div', 'md'), {}), ...(steps.length ? [make('h3', '', 'What it did'), list('did', steps)] : [])] : [...(plan.length ? [list('plan', plan)] : []), ...(steps.length ? [make('h3', '', 'So far'), list('did', steps)] : [])]));
    const f = h.state === 'done' && h.file; r.sheet.hidden = !f; r.el.classList.toggle('has', !!f); if (f && !r.sheet.firstChild) { const i = make('img'), t = make('span'); i.src = f.thumb; i.alt = ''; t.append(make('b', '', f.name), make('small', '', `${f.kind === 'pdf' ? 'PDF' : 'Word'}${f.pages ? `, ${f.pages} ${f.pages === 1 ? 'page' : 'pages'}` : ''}. In Documents, folder Blob`)); r.sheet.append(i, t); }
    if (open && h.state === 'done') r.more.firstChild.append(markdown(h.text));
    const buttons = busy(h) ? [button('no', 'Stop', () => send('crew-stop', h.id))] : h.state === 'done' ? [f ? button('yes', 'Open', () => send('crew-open', h.id)) : h.does ? button('yes', 'See the draft', () => send('crew-do', h.id)) : open ? button('yes', 'Talk about it', () => send('crew-talk', h.id)) : button('no', 'Open', () => { opened = h.id; draw(last); }), ...(f ? [button('no', 'Show in folder', () => send('crew-folder', h.id))] : []), ...(open && !f ? [button('no', 'Copy', (b) => { send('copy', h.text); b.textContent = 'Copied'; setTimeout(() => { b.textContent = 'Copy'; }, 1200); })] : []), button('no', 'Throw away', () => send('crew-drop', h.id))] : [button('yes', 'Try again', () => send('crew-again', h.id)), button('no', 'Throw away', () => send('crew-drop', h.id))];
    r.foot.replaceChildren(...buttons);
  }
  function draw(list, open) {
    last = list || []; if (open) opened = open; grew(); clearInterval(clock); if (!last.length) { rows.clear(); box.replaceChildren(make('div', 'none', 'No agents yet. Say “send an agent to find me three good microphones”, and one goes off while you do something else.')); return; }
    for (const [id] of rows) if (!last.some((h) => h.id === id)) rows.delete(id); box.replaceChildren(...last.map((h) => { let r = rows.get(h.id); if (!r) rows.set(h.id, r = row(h)); fill(r, h); return r.el; }));
    if (last.some(busy)) clock = setInterval(() => { if (!box.isConnected || !box.offsetParent) return clearInterval(clock); for (const h of last) if (busy(h)) rows.get(h.id).time.textContent = side(h); }, 1000);
  }
  return { draw };
}
