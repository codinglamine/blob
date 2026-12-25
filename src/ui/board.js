// The whiteboard. Claude's drawing comes in lines, one thing per line (prompt.md says which); each is drawn as if by hand, one
// after the other. A line it can't read is left out, never run. You can draw on it too, right over everything.
const $ = (id) => document.getElementById(id), list = $('list'), body = document.body;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let model = null, paper = null, models = [], sheet = null, waiting = [], busy = 0, mine = [], lines = 0;
let sheets = [], things = [], part = '', side = 'left'; // what it can point at, under which title, and on which side of the blob this is

const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
list.addEventListener('animationend', (e) => e.target.classList.remove('late', 'come', 'write')); // drawn: from here on it can be put in the light or in the shade
const put = (e, ms) => { if (ms) e.style.setProperty('--ms', ms + 'ms'); list.append(e); return e; };
function tex(text, big) { const s = make('span', 'f'); try { katex.render(text, s, { throwOnError: true, displayMode: false, strict: false, trust: false, maxExpand: 200 }); } catch { s.textContent = text; } return s; }
const num = (s) => { const f = sum(s), own = sheet; return () => f(own ? own.vars : {}); }; // a number, maybe with a slider's name in it
const range = (s) => { const m = /^(\S+?)(?:\.\.|,)(\S+)$/.exec(s); return m ? [sum(m[1])({}), sum(m[2])({})] : null; };

// One line. It gives back how long it takes to draw, in ms.
function draw(row) {
  let col; if (!/^\s*math\b/i.test(row)) row = row.replace(/\s*@([a-z]+)\b/gi, (m, c) => { if (/^\s*solid\b/i.test(row)) { col = c.toLowerCase(); return ''; } if (!INKS.includes(c)) return m; col = c; return ''; }); // its colour, wherever it stands. A solid has more of them (PAINT in model.js)
  const cut = /^\s*math\b/i.test(row) ? row.lastIndexOf(' | ') : -1; // in maths a | can be part of it: only the last one with room round it counts
  let [head, ...labels] = (/^\s*math\b/i.test(row) ? (cut > 0 ? [row.slice(0, cut), row.slice(cut + 3)] : [row]) : row.split('|')).map((t) => t.trim());
  const m = /^(\w+)\s*(.*)$/.exec(head); if (!m) return 0;
  const cmd = m[1].toLowerCase(); let rest = m[2].trim();
  const [label, second] = labels, args = () => rest.replace(/,\s*/g, ' ').split(/\s+/).filter(Boolean), nums = () => args().map(num), pairs = (a) => { const out = []; for (let i = 0; i + 1 < a.length; i += 2) out.push([a[i], a[i + 1]]); return out; };
  const on = () => { if (!sheet) { sheet = new Sheet({ x0: -5, x1: 5, axes: true }); sheet.part = part; sheets.push(sheet); put(sheet.el).classList.add('come'); } return sheet; };
  if (cmd === 'clear') { wipe(); return 200; }
  if (cmd === 'focus') return focus_(rest, label);
  if (cmd === 'title') { if (!list.children.length) $('title').textContent = rest; else put(make('h2', 'title come', rest)); part = rest; return 180; }
  if (cmd === 'note') { const e = put(make('p', 'note come', rest)); things.push({ name: rest, part, row: e }); return 260; }
  if (cmd === 'math') { sheet = null; const e = make('div', 'math'), f = tex(rest), ms = Math.max(320, Math.min(900, rest.length * 14)); f.classList.add('write'); f.style.setProperty('--ms', ms + 'ms'); e.append(f); if (label) { const n = make('span', 'n come', label); n.style.animationDelay = ms * 0.7 + 'ms'; e.append(n); } put(e); things.push({ name: label || rest, part, row: e, tex: rest }); return ms + 120; }
  if (cmd === 'graph') { const a = args(), r = a.length && /\.\.|,/.test(a[0]) ? a.map(range) : null, v = r ? r.flat() : a.map((s) => sum(s)({})); if (!(v[1] > v[0])) throw new Error('no range'); sheet = new Sheet({ x0: v[0], x1: v[1], y0: v[2], y1: v[3], axes: true, pi: /pi|π/.test(rest), labels: [label, second] }); sheet.part = part; sheets.push(sheet); put(sheet.el).classList.add('come'); return 300; }
  if (cmd === 'sheet' || cmd === 'sketch') { const v = args().map((s) => sum(s)({})); const [x0, x1, y0, y1] = v.length >= 4 ? v : [0, v[0] || 100, 0, v[1] || 60]; if (!(x1 > x0 && y1 > y0)) throw new Error('no size'); sheet = new Sheet({ x0, x1, y0, y1 }); sheet.part = part; sheets.push(sheet); put(sheet.el); return 60; }
  if (cmd === 'slider') { const [name, a, b, c] = args(), from = sum(a)({}), to = sum(b)({}), start = c === undefined ? (from + to) / 2 : sum(c)({}), s = on().slide(name, from, to, start), e = make('label', 'slide come'), n = make('b', '', ''), i = make('input'), say = (v) => { n.textContent = `${name} = ${nice(Number(v.toFixed(2)))}`; }; Object.assign(i, { type: 'range', min: from, max: to, step: (to - from) / 200 }); i.value = start; i.oninput = () => { say(Number(i.value)); s.set(Number(i.value)); }; say(start); e.append(n, i); if (label) i.setAttribute('aria-label', label); put(e); return 260; }
  if ((cmd === 'model' || cmd === 'paper') && !list.children.length && $('title').textContent === 'Whiteboard') $('title').textContent = rest || 'Whiteboard';
  if (cmd === 'model') { sheet = null; model = new Model(rest || 'Model'); model.still = calm.matches; models.push(model); const own = model; own.el.querySelector('.stl').onclick = () => app.send('save', { kind: 'stl', name: own.title, data: stl(own.parts.map((p) => p.solid)) }); own.el.querySelector('.more').onclick = () => app.send('go-on', { kind: '3d', what: own.story() }); put(own.el); return 200; }
  if (cmd === 'solid') { if (!model) draw('model Model'); const own = model; own.add(solidOf(rest), label || '', col); const it = own.parts[own.parts.length - 1]; it.row = `${label || 'part'}: ${rest}`; things.push({ name: label || rest, part, row: own.el, on: () => own.light(it) }); return 260; }
  if (cmd === 'paper') { sheet = null; paper = new Paper(rest || 'Page'); const own = paper; put(own.el); own.el.querySelector('.docx').onclick = () => app.send('save', { kind: 'docx', name: own.title, data: own.rows() }); own.el.querySelector('.copy').onclick = () => { app.send('copy-page', { html: own.html(), text: own.plain() }); own.told('.copy', 'Copied'); }; own.el.querySelector('.more').onclick = () => app.send('go-on', { kind: 'doc', what: `Make this into a document:\n\n${own.plain()}` }); return 240; }
  if (['head', 'para', 'item', 'step'].includes(cmd)) { if (!paper) draw('paper Page'); return paper.add(cmd, row.trim().replace(/^\w+\s*/, '')); }
  if (['picture', 'video', 'link'].includes(cmd)) return real(cmd, rest, label);
  if (cmd === 'places') { const id = Number((/^#(\d+)/.exec(rest) || [])[1]); if (!id) return 0; sheet = null; const m = new PlaceMap(id); put(m.el).classList.add('come'); m.el.dataset.real = id; maps.set(id, m); if (came.has(id)) m.fill(came.get(id)); return 320; }
  const s = on();
  if (cmd === 'plot') { s.plot(rest, label, col); return 800; }
  if (cmd === 'curve') { const [fx, fy, t] = rest.split(';').map((x) => x.trim()), [a, b] = (t || '0..2*pi').split(/\.\.|\s+/).map(num); s.curve(fx, fy, a, b, label, col); return 800; }
  if (cmd === 'area') { const k = /^(.*?)\s+(\S+?)(?:\.\.|\s+)(\S+)$/.exec(rest); s.area(k[1], num(k[2]), num(k[3]), label, col); return 450; }
  if (cmd === 'tangent') { const k = /^(.*)\s+(\S+)$/.exec(rest); s.tangent(k[1], num(k[2]), label, col); return 700; }
  if (cmd === 'slope') { s.slope(rest.replace(/\s+(dash|thin)$/, ''), col); return 450; }
  if (cmd === 'point') { const [x, y] = nums(); s.point(x, y, label, col); return 280; }
  if (['line', 'arrow', 'dash'].includes(cmd)) { s.poly(pairs(nums()), { label, col, arrow: cmd === 'arrow', dash: cmd === 'dash' }); return 480; }
  if (cmd === 'poly' || cmd === 'blob') { s.poly(pairs(nums()), { label, col, close: true, round: cmd === 'blob' }); return !s.axes && col ? 360 : 700; }
  if (cmd === 'bend') { s.poly(pairs(nums()), { label, col, round: true }); return 600; }
  if (cmd === 'rect') { const [x, y, w, h] = nums(); s.poly([[x, y], [() => x() + w(), y], [() => x() + w(), () => y() + h()], [x, () => y() + h()]], { label, col, close: true }); return 600; }
  if (cmd === 'circle') { const [x, y, r] = nums(); s.circle(x, y, r, label, col); return 600; }
  if (cmd === 'arc') { const [x, y, r, a, b] = nums(); s.circle(x, y, r, label, col, a, b); return 480; }
  if (cmd === 'move') { // move rock X(t); Y(t); 0 4 | name
    const k = /^(rock|stone|ball|box|block|car)?\b\s*(.*)$/i.exec(rest), [fx, fy, t] = k[2].split(';').map((x) => x.trim()), [a, b] = (t || '0 3').split(/\.\.|\s+/).map(num), kind = { rock: 'rock', stone: 'rock', box: 'box', block: 'box', car: 'box' }[(k[1] || '').toLowerCase()] || 'ball';
    s.mover(kind, fx, fy, a, b, label, col, /speed|velocity/i.test(second || '')); if (/^\s*move\b/i.test(waiting[0] || '')) return 30; // the next one moves together with this one
    const ms = s.play(calm.matches); if (!s.again) { s.again = make('button', 'again come'); s.again.innerHTML = iconText('play') + 'Play again'; s.again.addEventListener('click', () => { calm_(); s.play(calm.matches); }); put(s.again); } return ms + 350;
  }
  if (cmd === 'text') { const [x, y] = nums(); s.text(x, y, label || '', col); return 240; }
  return 0;
}
// --- Something real: a picture, a video, a page ---------------------------------------------------------------
// "picture #3 periodic table | caption". The place is there at once; what goes in it comes a moment later (fill), or was there already.
const came = new Map(), PLAY = iconText('play'), GO = iconText('away');
const PREV = iconText('back'), NEXT = iconText('next');
function real(cmd, rest, label) {
  const m = /^#(\d+)\s*(.*)$/.exec(rest); if (!m) return 0; const id = Number(m[1]); sheet = null; let e;
  if (cmd === 'picture') {
    e = make('figure', 'pic come wait'); const f = make('div', 'frame'), i = make('img'), c = make('figcaption'), t = make('span', '', label || ''), by = make('small', '', 'Looking for a picture'), turn = make('div', 'turn'); i.alt = label || m[2]; i.draggable = false; t.hidden = !label;
    for (const [svg, way, say] of [[PREV, -1, 'The one before'], [NEXT, 1, 'Another picture']]) { const b = make('button', 'ib'); b.type = 'button'; b.innerHTML = svg; b.title = say; b.setAttribute('aria-label', say); b.onclick = () => { e.classList.add('wait'); app.send('turn', { id, by: way }); }; turn.append(b); }
    by.onclick = () => app.send('go', id); turn.hidden = true; f.append(i); const words_ = make('div', 'by'); words_.append(t, by); c.append(words_, turn); e.append(f, c);
  } else {
    e = make('button', `${cmd === 'video' ? 'video wait' : 'page'} come`); e.type = 'button'; const p = make('span', 'face'), w = make('span', 'by'); p.innerHTML = cmd === 'video' ? PLAY : GO; w.append(make('b', '', label || 'A video'), make('small', '', m[2] || 'YouTube')); e.append(p, w); e.onclick = () => app.send('go', id);
  }
  e.dataset.real = id; put(e); things.push({ name: label || m[2], part, row: e }); if (came.has(id)) fill(came.get(id)); return 320;
}
function fill(o) {
  came.set(o.id, o); if (o.places) { const m = maps.get(o.id); if (m) m.fill(o); return; } const e = list.querySelector(`[data-real="${o.id}"]`); if (!e) return; const low = $('scroll').scrollHeight - $('scroll').scrollTop - $('scroll').clientHeight < 60;
  const small = e.querySelector('small');
  if (e.matches('.pic')) {
    if (o.none) { e.classList.remove('wait'); e.classList.add('none'); small.textContent = 'I couldn’t find a good picture of this.'; return fit(); }
    const i = e.querySelector('img'), next = new Image(); next.onload = () => { const f = e.querySelector('.frame'), r = o.w / o.h; f.style.aspectRatio = Math.max(1.22, Math.min(2.4, r)); if (!o.drawn && r < 1.2) { const b = f.querySelector('i') || f.insertBefore(make('i'), i); b.style.backgroundImage = `url(${o.data})`; } else f.querySelector('i')?.remove(); i.src = o.data; // always as wide as the rest. Beside a tall photo stands the photo itself, out of focus
      e.classList.remove('wait'); e.classList.toggle('drawn', !!o.drawn); small.textContent = o.by || o.title; small.title = `${o.title}. Click to see where it comes from`; e.querySelector('.turn').hidden = o.n < 2; if (low) requestAnimationFrame(() => $('scroll').scrollTo({ top: 1e6, behavior: calm.matches ? 'auto' : 'smooth' })); fit(); }; next.src = o.data; return;
  }
  e.classList.remove('wait'); e.querySelector('b').textContent = o.title; small.textContent = o.by; if (o.data) { const i = make('img'); i.alt = ''; i.src = o.data; e.querySelector('.face').prepend(i); e.classList.add('has'); } fit();
}
app.on('fill', fill);

// --- Pointing -----------------------------------------------------------------------------------------------
// "focus demand": the thing with that name comes forward, the rest of its graph steps back, and a pointer goes there. By itself
// it is over after a while, or when the next one comes. "focus" alone: enough of that.
let off = 0, tipAt = null;
const plainly = (t) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
function find(name, where) {
  const all = [...things, ...sheets.flatMap((s) => s.things.map((t) => ({ ...t, sheet: s, part: s.part })))].filter((t) => !where || plainly(t.part || '').includes(plainly(where))), n = plainly(name), last = (f) => all.filter(f).pop();
  return last((t) => plainly(t.name) === n) || last((t) => t.tex && t.tex.replace(/\s/g, '') === name.replace(/\s/g, '')) || (n.length > 2 && (last((t) => plainly(t.name).startsWith(n)) || last((t) => ` ${plainly(t.name)} `.includes(` ${n} `)) || last((t) => ` ${n} `.includes(` ${plainly(t.name)} `))));
}
function calm_() { clearTimeout(off); for (const m of maps.values()) m.light(0); for (const m of models) m.light(null); tipAt = null; $('tip').classList.remove('on'); for (const e of list.querySelectorAll('.hot')) e.classList.remove('hot'); for (const e of list.querySelectorAll('.dim')) e.classList.remove('dim'); }
function focus_(name, where) {
  if (!name) { calm_(); return 120; }
  const home = $('sheet').getBoundingClientRect(), xy = /^(-?[\d.]+)[ ,]+(-?[\d.]+)$/.exec(name); let t = find(name, where), p, lie = null;
  if (!t && xy && sheets.length) { const s = sheets[sheets.length - 1], x = s.X(+xy[1]), y = s.Y(+xy[2]); t = { sheet: s, els: [], at: () => [x, y] }; }
  if (!t) throw new Error('nothing is called that');
  for (const e of list.querySelectorAll('.hot')) e.classList.remove('hot'); for (const e of list.querySelectorAll('.dim')) e.classList.remove('dim');
  const box = (t.row || t.sheet.el).getBoundingClientRect();
  if (t.on) { t.on(); const b = $('scroll'), r = t.row.getBoundingClientRect(), q = b.getBoundingClientRect(); if (r.top < q.top || r.bottom > q.bottom) t.row.scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' }); clearTimeout(off); off = setTimeout(calm_, 11000); return 300; } // a place: its pin and its row, no pointer
  if (t.row) { t.row.classList.add('hot'); p = [Math.min(box.width - 8, (t.row.querySelector('.f') || t.row).getBoundingClientRect().width + 14), box.height / 2]; }
  else { const k = box.width / t.sheet.W, q = t.sheet.touch(t), dot = t.els.some((e) => e.matches('.dot')) ? 4 : 0; lie = q; p = [(q.x + q.fx * dot) * k, (q.y + q.fy * dot) * k]; if (t.els.length) { t.sheet.el.classList.add('dim'); for (const e of t.els) e.classList.add('hot'); } }
  const to = [box.x - home.x + p[0], box.y - home.y + p[1]], tip = $('tip'), view = $('scroll'), up = to[1] - view.scrollTop;
  if (up < 30 || up > view.clientHeight - 40) view.scrollTo({ top: Math.max(0, to[1] - view.clientHeight / 2), behavior: calm.matches ? 'auto' : 'smooth' });
  if (!tipAt) { tip.style.transition = 'none'; move([side === 'left' ? home.width + 12 : side === 'right' ? -12 : home.width / 2, view.scrollTop + 10]); void tip.getBoundingClientRect(); tip.style.transition = ''; } // it comes from the blob
  tip.style.setProperty('--fx', lie ? lie.fx : to[0] > home.width - 46 ? -1 : 1); tip.style.setProperty('--fy', lie ? lie.fy : 1); move(to); tip.classList.add('on'); tip.classList.remove('ping'); void tip.getBoundingClientRect(); tip.classList.add('ping'); tipAt = to;
  const b = $('card').getBoundingClientRect(); app.send('drew', { x: Math.min(b.right, home.x + to[0]), y: Math.min(b.bottom, home.y + to[1]), look: true });
  clearTimeout(off); off = setTimeout(calm_, 11000); return 460;
}
function move([x, y]) { $('tip').style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; }

// --- What is being said, as a line under the drawing ---------------------------------------------------------
let tallest = 0;
function said(line) {
  const e = $('said'); if (!line) { e.hidden = true; e.style.minHeight = ''; tallest = 0; return fit(); }
  const same = e.dataset.who === line.who, low = e.scrollHeight - e.scrollTop - e.clientHeight < 30; e.hidden = false; e.dataset.who = line.who; e.className = `${line.who}${line.wait ? ' wait' : ''}${line.all ? ' all' : ''}`;
  if (e.textContent !== line.text) { const fresh = !line.all && !line.wait && line.who === 'blob'; e.textContent = line.text; if (fresh) { e.style.animation = 'none'; void e.offsetWidth; e.style.animation = ''; } }
  if (line.all) { e.style.minHeight = ''; if (low || !same) e.scrollTop = e.scrollHeight; } else { tallest = Math.min(74, Math.max(same ? tallest : 0, e.scrollHeight)); e.style.minHeight = tallest + 'px'; } // it doesn't get smaller and bigger with every sentence
  fit();
}

function step() {
  if (busy || !waiting.length) return;
  const row = waiting.shift(); let ms = 0; const had = list.children.length;
  try { ms = draw(row); if (ms) lines++; } catch (e) { console.info('board: left out', row, e.message); }
  if (ms) { body.classList.add('used'); body.classList.remove('free'); fit(); const el = list.lastElementChild; if (el && (list.children.length > had || (el.matches('.paper') && !el.contains(document.activeElement))) && !el.matches('.around')) $('scroll').scrollTo({ top: 1e6, behavior: calm.matches ? 'auto' : 'smooth' }); if (el && !/^\s*focus\b/i.test(row)) { const b = el.getBoundingClientRect(); app.send('drew', { x: b.x + b.width / 2, y: b.y + b.height / 2 }); } }
  busy = setTimeout(() => { busy = 0; step(); }, calm.matches ? 0 : waiting.length > 5 ? ms * 0.4 : ms * 0.85);
}
function wipe() { calm_(); for (const s of sheets) cancelAnimationFrame(s.frame); list.replaceChildren(); maps.clear(); for (const m of models) m.end(); models = []; model = paper = null; sheet = null; sheets = []; things = []; part = ''; lines = 0; mine = []; ink(); $('title').textContent = 'Whiteboard'; body.classList.remove('used'); fit(); }
function fit() { $('clear').hidden = $('ask').hidden = !lines && !mine.length; $('undo').hidden = !mine.length; app.send('tall', Math.ceil($('card').getBoundingClientRect().height)); }
new ResizeObserver(() => fit()).observe($('card'));

// --- Your own pen -------------------------------------------------------------------------------------------
let pen = null, onPic = null, from = [0, 0];
const at = (e) => { const b = $('ink').getBoundingClientRect(); return [e.clientX - b.x, e.clientY - b.y]; };
const smooth_ = (p) => p.length < 3 ? `M${p[0].join(' ')}L${p[p.length - 1].map((v) => v + 0.1).join(' ')}` : p.slice(1, -1).reduce((d, q, i) => `${d}Q${q[0].toFixed(1)} ${q[1].toFixed(1)} ${((q[0] + p[i + 2][0]) / 2).toFixed(1)} ${((q[1] + p[i + 2][1]) / 2).toFixed(1)}`, `M${p[0][0].toFixed(1)} ${p[0][1].toFixed(1)}`);
function ink() { $('ink').replaceChildren(...mine.map((p) => { const e = document.createElementNS('http://www.w3.org/2000/svg', 'path'); e.setAttribute('d', smooth_(p)); return e; })); }
$('scroll').addEventListener('pointerdown', (e) => { if (e.button !== 0 || e.target.closest('.slide, .again, .page, .video, .turn, .pic small, .around, .model, .paper')) return; onPic = e.target.closest('.pic:not(.wait, .none) .frame'); from = [e.clientX, e.clientY]; calm_(); $('scroll').setPointerCapture(e.pointerId); pen = [at(e)]; mine.push(pen); body.classList.add('used'); ink(); });
$('scroll').addEventListener('pointermove', (e) => { if (!pen) return; for (const c of e.getCoalescedEvents ? e.getCoalescedEvents() : [e]) { const p = at(c), q = pen[pen.length - 1]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 1.5) pen.push(p); } $('ink').lastElementChild.setAttribute('d', smooth_(pen)); });
const lift = (e) => { if (!pen) return; pen = null; if (onPic && e && e.type === 'pointerup' && Math.hypot(e.clientX - from[0], e.clientY - from[1]) < 4) { mine.pop(); ink(); if (!mine.length && !lines) body.classList.remove('used'); app.send('large', Number(onPic.parentElement.dataset.real)); return; } // a click on a picture: large. A line over it: that is your pen
  app.send('mine', mine.length); fit(); };
$('scroll').addEventListener('pointerup', lift); $('scroll').addEventListener('pointercancel', lift);
const undo = () => { mine.pop(); ink(); app.send('mine', mine.length); if (!mine.length && !lines) body.classList.remove('used'); fit(); };
$('undo').onclick = undo; $('clear').onclick = () => { waiting = []; wipe(); app.send('mine', 0); }; $('ask').onclick = () => app.send('ask'); $('close').onclick = () => app.send('close');
for (const bar of [document.querySelector('header'), $('said')]) {
  let on = false; const stop = () => { if (!on) return; on = false; body.classList.remove('held'); app.send('drop'); };
  bar.addEventListener('pointerdown', (e) => { if (e.button !== 0 || e.target.closest('button') || (bar.id === 'said' && bar.scrollHeight > bar.clientHeight + 2)) return; on = true; bar.setPointerCapture(e.pointerId); body.classList.add('held'); app.send('grab'); });
  bar.addEventListener('pointermove', () => { if (on) app.send('drag'); }); bar.addEventListener('pointerup', stop); bar.addEventListener('pointercancel', stop); bar.addEventListener('lostpointercapture', stop);
}
addEventListener('keydown', (e) => { if (e.key === 'Escape') app.send('close'); if (e.key === 'z' && e.ctrlKey) undo(); });

const lean = (s) => { side = s; document.documentElement.style.setProperty('--ox', s === 'left' ? '100%' : s === 'right' ? '0%' : '50%'); };
app.on('look', ({ dark, mine: m, side: s }) => { document.documentElement.dataset.scheme = dark ? 'dark' : 'light'; document.documentElement.style.setProperty('--mine', m); lean(s); }); app.on('side', lean);
app.on('enter', () => { body.classList.remove('out', 'in'); void body.offsetWidth; body.classList.add('in'); body.classList.toggle('free', !lines && !waiting.length); fit(); });
app.on('leave', () => { body.classList.remove('in'); body.classList.add('out'); });
app.on('draw', (rows) => { waiting.push(...rows); step(); });
app.on('said', said);
app.on('wipe', () => { waiting = []; clearTimeout(busy); busy = 0; wipe(); });
app.send('ready');
