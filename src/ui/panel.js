// The panel: your questions, Claude's answers, earlier chats and the settings. The app (src/main.js) keeps everything; this
// page draws the state it is sent, and sends back what you press.
const $ = (id) => document.getElementById(id);
const card = $('card'), log = $('log'), input = $('input'), body = document.body, scroller = $('scroll');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let state = null, drawn = 0, shownChat = '', files = [], placeholder = '';
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const STEPS = { think: 'Thinking', look: 'Looking at your screen', web: 'Searching the web', write: 'Writing', into: 'Looking in your account' };
const drawSettings = settingsPage($('settings-inner'), app.send), drawTodo = todoPage($('todo-inner'), app.send), drawNews = newsPage($('news-inner'), app.send), brief = briefList($('brief-inner'), $('brief-foot'), app.send), mail = briefList($('mail-inner'), $('mail-foot'), app.send, 'mail');

// --- Its height: as tall as what is in it, up to what fits on the screen ------------------------------
let tall = 0;
function fit() {
  if (!state) return;
  const view = body.dataset.view, inner = document.querySelector(`.view[data-view="${view}"] .inner`);
  const want = Math.min(state.max, Math.ceil($('head').offsetHeight + inner.offsetHeight + (view === 'chat' ? $('composer').offsetHeight + 10 : view === 'brief' || view === 'mail' ? $(view + '-foot').offsetHeight : 0)));
  if (want === tall) return edges();
  tall = want; card.style.transitionDuration = state.busy && state.draft ? '110ms' : ''; card.style.height = want + 'px'; // while words come in it keeps up with them
  app.send('tall', want);
  edges();
}
new ResizeObserver(fit).observe($('composer')); new ResizeObserver(fit).observe($('brief-foot')); new ResizeObserver(fit).observe($('mail-foot'));
for (const i of document.querySelectorAll('.inner')) new ResizeObserver(() => { fit(); if (follow) toEnd(); }).observe(i);

// It follows an answer down until your question is at the top, and stops there: a long answer is read from its beginning.
let follow = true, gliding = 0;
function goal() {
  const asked = log.querySelectorAll('.msg.user'), last = asked[asked.length - 1], end = scroller.scrollHeight - scroller.clientHeight;
  if (state && state.pending) return end; // it asks you something: that has to be in sight, with its buttons
  return last ? Math.max(0, Math.min(end, last.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop - 6)) : 0;
}
function toEnd(now) { // it glides there, a part of the way in each frame
  if (state && tall < state.max) return; // everything fits: the card is still growing, there is nothing to scroll
  if (now || calm.matches) { cancelAnimationFrame(gliding); gliding = 0; scroller.scrollTop = goal(); return; }
  if (gliding) return;
  const step = () => { const left = goal() - scroller.scrollTop; gliding = 0; if (left <= 0.5 || !follow) return; scroller.scrollTop += Math.max(1, left * 0.24); gliding = requestAnimationFrame(step); };
  gliding = requestAnimationFrame(step);
}
function edges() { for (const s of document.querySelectorAll('.scroll')) { s.classList.toggle('up', s.scrollTop > 2); s.classList.toggle('down', s.scrollHeight - s.scrollTop - s.clientHeight > 2); } body.classList.toggle('scrolled', scroller.scrollTop > 28); }
for (const s of document.querySelectorAll('.scroll')) s.addEventListener('scroll', edges, { passive: true });
scroller.addEventListener('wheel', () => { follow = false; }, { passive: true }); // you scroll: it lets you
card.addEventListener('transitionend', (e) => { if (e.target === card) { edges(); if (follow) toEnd(); } });

// --- The talk ---------------------------------------------------------------------------------------------
// The answer while it is being written: only the block that is still growing is built again, and every word fades in,
// counted from the moment it came. `born` remembers which letters came when.
const FADE = 280;
let built = [], born = [];
function grown(box, text) {
  const list = blocks(text), keys = list.map((b) => JSON.stringify(b));
  let same = 0; while (same < built.length && same < keys.length - 1 && built[same] === keys[same]) same++;
  while (box.childNodes.length > same) box.lastChild.remove();
  box.append(...markdown(list.slice(same)).childNodes); built = keys;
  if (calm.matches) return;
  const now = performance.now(), total = box.textContent.length, was = born.length ? born[born.length - 1].to : 0;
  if (total > was) born.push({ from: was, to: total, t: now });
  const young = born.filter((b) => now - b.t < FADE), walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT), nodes = [];
  born = young.length ? young : born.slice(-1);
  if (!young.length) return;
  while (walk.nextNode()) nodes.push(walk.currentNode);
  for (let i = nodes.length - 1, end = total; i >= 0 && end > young[0].from; i--) {
    const node = nodes[i], start = end - node.length;
    for (let k = young.length - 1; k >= 0; k--) {
      const a = Math.max(young[k].from, start) - start, z = Math.min(young[k].to, end) - start;
      if (a >= z) continue;
      if (z < node.length) node.splitText(z);
      const piece = a ? node.splitText(a) : node, s = el('span', 'fresh');
      s.style.animationDelay = `${Math.round(young[k].t - now)}ms`; piece.replaceWith(s); s.append(piece);
      if (!a) break;
    }
    end = start;
  }
}
// A mail it wrote for you. As long as it waits, you can write in it; what stands here is what goes out.
function letter(m, open) {
  const out = [], tell = () => app.send('mail-edit', { id: m.id, to: to.value, subject: about.value, body: words.value }), field = (name, value, one = true) => { const l = el('label', 'to_'), i = el(one ? 'input' : 'textarea'); l.append(el('span', '', name), i); i.value = value; i.readOnly = !open; i.spellcheck = false; i.setAttribute('aria-label', name); i.oninput = () => { if (!one) tall_(); tell(); }; i.onkeydown = (e) => e.stopPropagation(); out.push(l); return i; };
  const to = field('To', m.mail.to), cc = m.mail.cc || m.mail.bcc ? field('Cc', [m.mail.cc, m.mail.bcc && `${m.mail.bcc} (bcc)`].filter(Boolean).join(', ')) : null, about = field('Subject', m.mail.subject), words = field('Message', m.mail.body, false); if (cc) cc.readOnly = true;
  if (m.mail.kind === 'reply' && !m.mail.subject) about.closest('label').remove(), out.splice(out.indexOf(about.closest('label')), 1);
  words.closest('label').className = 'words_'; const tall_ = () => { words.style.height = '0px'; words.style.height = words.scrollHeight + 'px'; fit(); }; requestAnimationFrame(tall_);
  // Who it goes to, on the colour, with their face; the letter itself on a sheet.
  const h = el('div', 'head_'), who = el('div'), sheet = el('div', 'sheet'), face = () => faceFor(to.value === m.mail.to ? m.mail.who || to.value : to.value), top = out.shift(); who.append(top, el('small', '', m.mail.kind === 'reply' ? (m.mail.who ? `Your reply to ${m.mail.who}` : 'Your reply') : m.mail.kind === 'draft' ? 'A draft' : 'A new mail')); h.append(face(), who); to.addEventListener('input', () => h.firstChild.replaceWith(face())); sheet.append(...out); return [h, sheet];
}
const plateKey = (m) => JSON.stringify([m.how, state.plate === m.id, m.cards.map((c) => { const h = c.helper && state.crew.find((x) => x.id === c.helper); return h ? h.state + h.now : c.helper || ''; })]);
function message(m) {
  if (m.role === 'bell') { const b = el('div', 'msg bell'); b.append(iconOf('bell'), el('span', '', m.text)); return b; }
  if (m.role === 'error' || m.role === 'note') return el('div', 'msg ' + m.role, m.text);
  if (m.role === 'plate') { // what it could take off your hands: a card for each, and off they go when you say so
    const b = el('div', 'msg plate'), open = state.plate === m.id; b.dataset.ask = m.id; b.dataset.key = plateKey(m); if (m.why && open) b.append(el('p', 'why', m.why)); const cards = el('div', 'cards');
    cards.append(...m.cards.map((c, i) => { const h = c.helper && state.crew.find((x) => x.id === c.helper), k = el('div', 'card_'), about = kindOf(c.name, (c.from || []).join(' '), c.what); k.dataset.tint = about.tint; k.append(tileOf(about.icon), el('b', '', c.name), el('p', '', c.what)); if (c.helper) { const g = el('button', 'to', !h ? 'Gone' : h.state === 'done' ? 'Done. Look at it' : h.state === 'works' ? h.now || 'Working on it' : h.state === 'waits' ? 'Waits for its turn' : 'Didn’t work'); g.type = 'button'; g.disabled = !h; g.onclick = () => app.send('view', 'crew'); k.append(g); } else if (open) { const d = el('button', 'yes', 'Do it'); d.type = 'button'; d.onclick = () => app.send('plate', { id: m.id, list: [i] }); k.append(d); } return k; })); b.append(cards);
    const left = m.cards.map((c, i) => i).filter((i) => !m.cards[i].helper); if (open && left.length) { const r = el('div', 'yn'), all = el('button', 'yes', left.length === 2 ? 'Do both' : `Do all ${left.length}`), no = el('button', 'no', 'Not now'); all.type = no.type = 'button'; all.onclick = () => app.send('plate', { id: m.id, list: left }); no.onclick = () => app.send('plate', { id: m.id, list: [] }); if (left.length > 1) r.append(all); r.append(no); b.append(r); } return b;
  }
  if (m.role === 'ask') { // something in one of your accounts: what it will be, and a yes or a no
    const b = el('div', 'msg asks'), open = !m.how && state.pending === m.id; b.dataset.ask = m.id; b.dataset.key = `${m.how || ''}${state.pending === m.id}`; if (m.mail) { b.classList.add('letter'); b.dataset.tint = 'blue'; b.append(...letter(m, open)); } else { const about = kindOf(m.text, m.from || m.app, m.detail), h = el('div', 'head_'), t = el('div'); b.dataset.tint = about.tint; t.append(el('b', '', m.text)); if (m.detail) t.append(el('p', '', m.detail)); h.append(tileOf(about.icon), t); b.append(h); }
    if (open && m.mail) { const r = el('div', 'yn'), press = (cls, text, more) => { const x = el('button', cls, text); x.type = 'button'; x.onclick = () => app.send('agree', { id: m.id, ...more }); r.append(x); }; if (m.mail.kind !== 'draft') press('yes', 'Send', { yes: true }); press(m.mail.kind === 'draft' ? 'yes' : 'keep', 'Save as draft', { yes: true, draft: true }); press('no', 'Don’t', { yes: false }); b.append(r); }
    else if (open) { const r = el('div', 'yn'), yes = el('button', 'yes', m.word === 'send' ? 'Send' : m.word === 'delete' ? 'Delete' : 'Do it'), no = el('button', 'no', 'Don’t'); yes.type = no.type = 'button'; yes.onclick = () => app.send('agree', { id: m.id, yes: true }); no.onclick = () => app.send('agree', { id: m.id, yes: false }); r.append(yes, no); b.append(r); }
    else { const s = el('span', 'how', m.how === 'done' ? (m.word === 'send' ? 'Sent' : m.mail ? 'Saved in your drafts' : 'Done') : m.how === 'claude' ? (m.copied ? 'Copied. Paste it in Claude' : 'In Claude. Press Enter there') : m.how === 'busy' ? 'Doing it' : m.how === 'bad' ? 'Didn’t work' : 'Not done'); if (m.link) { const l = el('button', 'to', m.how === 'claude' ? 'Open again' : 'Open'); l.type = 'button'; l.onclick = () => app.send('link', m.link); const r = el('div', 'yn'); r.append(s, l); b.append(r); } else b.append(s); }
    return b;
  }
  if (m.role === 'claude') { const b = el('div', 'msg claude'); b.append(markdown(m.text)); if (m.board) { const c = el('button', 'onboard'); c.type = 'button'; c.append(iconOf('board'), el('span', '', 'Show the whiteboard')); c.onclick = () => app.send('board', m.board); b.append(c); } if (m.mail) { const c = el('button', 'onboard'); c.type = 'button'; c.append(iconOf('mail'), el('span', '', 'Show the list')); c.onclick = () => app.send('view', 'mail'); b.append(c); } return b; }
  const b = el('div', 'msg user');
  if (m.thumb) { const i = el('img', 'shot'); i.src = m.thumb; i.alt = 'Your screen, as it was sent'; b.append(i); }
  b.append(el('div', 'bubble', m.text));
  const with_ = [m.seen && !m.thumb && 'your screen', ...(m.files || [])].filter(Boolean);
  if (with_.length) b.append(el('div', 'with', 'With ' + with_.join(', ')));
  return b;
}
const IDEAS = [['Help me with this exercise', 'Help me with the exercise on my screen.', 'learn', 'purple'], ['Explain what’s on my screen', 'Help me understand what’s on my screen.', 'search', 'blue'], ['Check what I wrote', 'Check what I wrote on my screen for mistakes.', 'write', 'yellow'], ['Quiz me on this', 'Quiz me on what’s on my screen.', 'todo', 'green'], ['Pick a part of my screen', 'part', 'part', 'pink']];
$('ideas').append(...IDEAS.map(([text, ask, look, tint], i) => {
  const b = el('button', 'idea'); b.type = 'button'; b.style.setProperty('--i', i); b.dataset.tint = tint; b.append(tileOf(look), el('span', '', text));
  b.onclick = () => { if (ask === 'part') app.send('part'); else if (ask) app.send('ask', { text: ask, screen: true, files: [] }); else { placeholder = 'What should I look up?'; input.placeholder = placeholder; input.focus(); } };
  return b;
}));

let clock = 0;
const tellTime = () => { const s = Math.floor((Date.now() - state.since) / 1000); $('time').textContent = state.busy && s > 3 ? `${s} s` : ''; };

function drawChat() {
  const { id } = state.chat, msgs = state.chat.msgs.filter((m) => m.cards || typeof m.text === 'string'), asked = msgs.length > 0; // a card that lost what was on it would keep everything after it from you
  if (id !== shownChat || msgs.length < drawn) { log.textContent = ''; drawn = 0; log.classList.toggle('quiet', id !== shownChat && asked && !state.busy); shownChat = id; follow = true; }
  const live = log.querySelector('.live');
  if (live && (msgs.length > drawn || !state.draft)) { live.remove(); if (msgs[drawn] && msgs[drawn].role === 'claude') log.classList.add('swap'); }
  for (const m of msgs.slice(0, drawn)) if (m.role === 'ask' || m.role === 'plate') { const b = log.querySelector(`[data-ask="${m.id}"]`), key = m.role === 'plate' ? plateKey(m) : `${m.how || ''}${state.pending === m.id}`; if (b && b.dataset.key !== key) b.replaceWith(message(m)); }
  for (; drawn < msgs.length; drawn++) log.append(message(msgs[drawn]));
  if (state.draft.trim()) {
    let d = log.querySelector('.live');
    if (!d) { d = log.appendChild(el('div', 'msg claude live')); d.append(el('div', 'md')); built = []; born = []; }
    grown(d.firstChild, state.draft);
  }
  requestAnimationFrame(() => log.classList.remove('swap'));
  $('hero').hidden = asked; $('turn').hidden = !asked;
  const last = msgs.findLast((m) => m.role !== 'plate' || !m.how), hint = !state.busy && last && last.hint, piece = !state.busy && !hint && last && last.piece;
  const more = !state.busy && state.settings.suggest && last && last.next ? last.next : []; // what you could say next
  $('turn').classList.toggle('busy', state.busy);
  const step = STEPS[state.step] || '';
  if ($('step').textContent !== step) { $('step').textContent = step; if (!calm.matches) $('step').animate([{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: 180, easing: 'ease-out' }); }
  const from = !state.busy && last && last.role === 'claude' ? last.by || '' : ''; $('by').textContent = from; $('by').hidden = !from;
  $('copy').hidden = !msgs.some((m) => m.role === 'claude'); $('again').hidden = !state.canAgain;
  clearInterval(clock); tellTime(); if (state.busy) clock = setInterval(tellTime, 1000);
  // Under a hint: what you may want next. The answer is offered after three.
  const chips = piece ? [['Got it, go on', 'Got it, go on.'], ['Say it another way', 'I don’t get it yet. Say it another way.'], ['Give me an exercise', 'Give me a small exercise on this.']] : !hint ? more.map((t) => [t, t]) : [['Another hint', 'Give me another hint.'], ['Check my try', null], ...(hint >= 3 ? [['Show the answer', 'Show me the answer, step by step.']] : [])];
  const key = hint || piece || more.length ? id + drawn : '';
  if ($('hints').dataset.key !== key) { $('hints').dataset.key = key; $('hints').replaceChildren(...chips.map(([text, ask], i) => { const b = el('button', '', text); b.type = 'button'; b.style.animationDelay = `${i * 40}ms`; b.onclick = () => { if (ask) app.send('ask', { text: ask, files: [] }); else { input.value = 'Here’s my try: '; grow(); input.focus(); input.setSelectionRange(input.value.length, input.value.length); } }; return b; })); }
  $('hints').hidden = !chips.length;
  body.classList.toggle('asked', asked); setTitle(state.chat.title || 'Blob');
  $('tip').hidden = !state.tip; $('tip').textContent = state.tip;
  $('new').hidden = !asked;
  input.placeholder = placeholder || (asked ? 'Reply' : 'Ask anything');
}

const RUNS = { blue: '#62a4ff', red: '#ff7b74', green: '#5ccf87', yellow: '#ffd45e', purple: '#a78fff', pink: '#ff92bd', orange: '#ffab6b', teal: '#4accc9' };
const mates = crewList($('crew-inner'), (what, x) => app.send(what, x), (t) => markdown(t), () => requestAnimationFrame(fit), (tint) => blobSvg({ color: 'custom', custom: RUNS[tint] || RUNS.blue, shape: (state && state.settings.shape) || 'round', wear: [] }, 30)); app.on('open-one', (id) => { if (state && state.view === 'crew') mates.draw(state.crew, id); });
function setTitle(text) {
  const t = $('title'); if (t.textContent === text) return;
  t.textContent = text; if (!calm.matches && getComputedStyle(t).opacity === '1' && !(body.classList.contains('asked') && body.dataset.view === 'chat')) t.animate([{ opacity: 0, transform: 'translateX(6px)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'ease-out' });
}

function drawPast() {
  const box = $('past-inner'), day = (t) => { const d = new Date(t), days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 864e5); return days < 1 ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : days === 1 ? 'Yesterday' : d.toLocaleDateString([], { day: 'numeric', month: 'short' }); };
  if (!state.past.length) { box.replaceChildren(el('div', 'none', 'Nothing here yet. Every chat you have is kept here, on this PC.')); return; }
  const rows = state.past.map((c, i) => {
    const r = el('div', 'old' + (c.id === state.chat.id ? ' on' : '')), x = el('button', 'ib'); r.tabIndex = 0; r.setAttribute('role', 'button');
    r.append(el('span', '', c.title || 'Chat'), el('time', '', day(c.at)));
    x.type = 'button'; x.title = 'Delete'; x.setAttribute('aria-label', 'Delete ' + c.title); x.append(iconOf('close')); x.onclick = (e) => { e.stopPropagation(); r.classList.add('gone'); setTimeout(() => app.send('forget', c.id), calm.matches ? 0 : 170); };
    r.style.setProperty('--i', Math.min(i, 12)); r.onpointerenter = () => light(r);
    r.append(x); r.onclick = () => app.send('open', c.id); r.onkeydown = (e) => { if (e.key === 'Enter' && e.target === r) app.send('open', c.id); };
    return r;
  });
  const light = (row) => rows.forEach((r) => r.classList.toggle('hot', r === row));
  box.onpointerleave = () => light(null);
  const clear = el('button', 'clear', 'Delete all'); clear.type = 'button'; let sure = false;
  clear.onclick = () => { if (sure) app.send('forget', ''); else { sure = true; clear.textContent = 'Delete all of them? Press again'; setTimeout(() => { sure = false; clear.textContent = 'Delete all'; }, 3000); } };
  box.replaceChildren(...rows, clear);
}

slidePill($('past-inner'), '.hot', 200); slidePill($('todo-inner'), '.hot', 200); slidePill($('brief-inner'), '.hot', 220); slidePill($('mail-inner'), '.hot', 220);

app.on('state', (s) => {
  const was = state; state = s;
  document.documentElement.dataset.scheme = s.dark ? 'dark' : 'light';
  const fill = blobFill(s.settings), own = s.settings.button === 'blob';
  document.documentElement.style.setProperty('--mine', fill); document.documentElement.style.setProperty('--strong', own ? fill : 'var(--ink)');
  document.documentElement.style.setProperty('--strong-on', own ? (isDark(fill) ? '#ffffff' : '#0c0c0e') : 'var(--on)');
  body.classList.toggle('down', s.grow === 'down');
  document.documentElement.style.setProperty('--ox', s.origin.x + 'px'); document.documentElement.style.setProperty('--oy', s.origin.y);
  const moved = body.dataset.view !== s.view;
  body.dataset.view = s.view;
  if (s.view !== 'chat') setTitle({ past: 'Earlier chats', todo: 'To-dos', brief: 'Your brief', mail: 'Your mail', news: 'What’s new', crew: 'Agents' }[s.view] || 'Settings');
  if (s.view === 'settings') drawSettings(s.settings, s);
  if (s.view === 'past') { $('past-inner').classList.toggle('still', !moved); drawPast(); }
  if (s.view === 'todo') drawTodo(s.tasks, moved);
  if (s.view === 'brief') { brief.draw(s.brief); if (moved) $('brief-inner').parentNode.scrollTop = 0; }
  if (s.view === 'mail') { mail.draw(s.mail); if (moved) $('mail-inner').parentNode.scrollTop = 0; }
  if (s.view === 'news') { drawNews(s.news, s.friends); if (moved) $('news-inner').parentNode.scrollTop = 0; }
  if (s.view === 'crew') mates.draw(s.crew);
  if (s.view === 'chat') drawChat();
  hearing(s.voice);
  ready();
  fit();
  if (moved && s.view === 'chat' && was) input.focus();
  if (follow) toEnd(moved || !was);
});
// Only the words that came in: cheaper than the whole state, twenty times a second.
app.on('draft', (d) => { if (!state) return; Object.assign(state, d); if (state.view === 'chat') { drawChat(); fit(); if (follow) toEnd(); } });
app.on('brief', (b) => { if (state && (state.view === 'brief' || state.view === 'mail')) { (state.view === 'mail' ? mail : brief).now(b); fit(); } }); // only the words under it, and which one is lit
app.on('enter', (o) => {
  body.classList.remove('out', 'in'); void body.offsetWidth;
  body.classList.add('in', 'still'); fit(); void body.offsetWidth; body.classList.remove('still');
  if (o && o.screen) { $('screen').checked = true; }
  if (state.view === 'chat') input.focus();
  setTimeout(() => body.classList.remove('in'), 700);
});
app.on('leave', () => { body.classList.remove('in'); body.classList.add('out'); app.send('unsent', input.value); });
app.on('words', (text) => { input.value = (input.value.trim() ? input.value.trim() + ' ' : '') + text; grow(); input.focus(); });

// --- Where you write ------------------------------------------------------------------------------------------
function ready() { const on = state && (state.busy || state.talking || !!input.value.trim() || files.length > 0); $('go').classList.toggle('on', !!on); const halt = state && (state.busy || (state.talking && !input.value.trim() && !files.length)); $('go').classList.toggle('busy', !!halt); $('go').title = halt ? 'Stop' : 'Send'; $('go').setAttribute('aria-label', $('go').title); }
function grow() { input.style.height = 'auto'; input.style.height = Math.min(160, input.scrollHeight) + 'px'; ready(); }
$('composer').addEventListener('submit', (e) => {
  e.preventDefault();
  if (state.busy) { app.send('stop'); return; }
  if (state.talking && !input.value.trim() && !files.length) { app.send('hush'); return; }
  const text = input.value.trim() || (files.length ? 'What is this?' : '');
  if (!text) return;
  app.send('ask', { text, screen: $('screen').checked, files: files.map(({ name, type, data }) => ({ name, type, data })) });
  input.value = ''; placeholder = ''; files = []; drawFiles(); $('screen').checked = false; follow = true; grow();
});
let typed = 0;
input.addEventListener('input', () => { grow(); const t = Date.now(); if (t - typed > 110) { typed = t; app.send('typing', input.value); } }); // the blob looks at what you type
input.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('composer').requestSubmit(); }
  else if (e.key === 'ArrowUp' && !input.value) { const m = state.chat.msgs.filter((x) => x.role === 'user').pop(); if (m) { e.preventDefault(); input.value = m.text; grow(); } }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && state.voice.on === true && !e.target.closest('button')) { e.preventDefault(); app.send('talk'); return; } // done talking
  if (e.key !== 'Escape' || e.defaultPrevented) return;
  if (state.talking) app.send('hush'); else if (state.voice.on) app.send('talk-cancel'); else if (state.view !== 'chat') app.send('view', 'chat'); else app.send('close');
});
$('back').onclick = () => app.send('view', 'chat');
$('past-open').onclick = () => app.send('view', 'past');
$('todo-open').onclick = () => app.send('view', 'todo');
$('settings-open').onclick = () => app.send('view', 'settings');
$('new').onclick = () => { app.send('new'); input.focus(); };
$('close').onclick = () => app.send('close');
$('again').onclick = () => { if (!calm.matches) $('again').firstElementChild.animate([{ rotate: '0deg' }, { rotate: '360deg' }], { duration: 420, easing: 'cubic-bezier(0.3, 0.7, 0.2, 1)' }); follow = true; app.send('again'); };
$('copy').onclick = () => { app.send('copy'); $('copy').classList.add('did'); setTimeout(() => $('copy').classList.remove('did'), 1200); };
log.addEventListener('click', (e) => {
  const a = e.target.closest('a'), c = e.target.closest('.copy-code');
  if (a) { e.preventDefault(); app.send('link', a.href); }
  if (c) { app.send('copy', c.previousSibling.innerText.trim()); c.textContent = 'Copied'; setTimeout(() => { c.textContent = 'Copy'; }, 1200); }
});

// --- Pictures and PDFs: pasted, dropped or picked ------------------------------------------------------------------
const TEXTS = /\.(txt|md|py|js|ts|jsx|tsx|html|css|json|csv|java|c|h|cpp|cs|go|rs|rb|php|sql|sh|ps1|yml|yaml|toml|ini|xml|tex|log)$/i;
const MOST = 4, PDF_MAX = 20 * 1024 * 1024;
const bytes = (blob) => new Promise((done, fail) => { const r = new FileReader(); r.onload = () => done(String(r.result).split(',')[1]); r.onerror = fail; r.readAsDataURL(blob); });
async function add(list) {
  for (const f of list) {
    if (files.length >= MOST) break;
    try {
      if (f.type === 'application/pdf') { if (f.size > PDF_MAX) throw new Error('That PDF is too big: 20 MB at most.'); files.push({ name: f.name || 'PDF', type: f.type, data: await bytes(f) }); }
      else if (f.type.startsWith('image/')) { // made smaller first: no more dots than Claude looks at
        const pic = await createImageBitmap(f), k = Math.min(1, 1920 / Math.max(pic.width, pic.height)), c = new OffscreenCanvas(Math.max(1, Math.round(pic.width * k)), Math.max(1, Math.round(pic.height * k))), g = c.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(pic, 0, 0, c.width, c.height);
        const data = await bytes(await c.convertToBlob({ type: 'image/jpeg', quality: 0.86 }));
        files.push({ name: f.name && f.name !== 'image.png' ? f.name : 'Picture', type: 'image/jpeg', data, pic: 'data:image/jpeg;base64,' + data });
      } else if (f.type.startsWith('text/') || TEXTS.test(f.name)) { // notes, or code you are writing
        const text = await f.text(); if (text.length > 200000) throw new Error('That file is too long: 200,000 letters at most.'); if (text.includes('\u0000')) throw new Error('That file isn’t text I can read.');
        files.push({ name: f.name, type: 'text/plain', data: await bytes(new Blob([text])) });
      } else throw new Error('Pictures, PDFs, and text or code files.');
    } catch (err) { log.append(el('div', 'msg note', err.message || 'That file could not be read.')); }
  }
  drawFiles(); ready(); input.focus();
}
function drawFiles() {
  $('files').hidden = !files.length;
  $('files').replaceChildren(...files.map((f) => { const b = el('div', 'file' + (f.pic ? ' pic' : '')), x = el('button', 'ib'); if (f.pic) { const p = el('img'); p.src = f.pic; p.alt = ''; b.append(p); } x.type = 'button'; x.title = 'Remove'; x.setAttribute('aria-label', 'Remove ' + f.name); x.append(iconOf('close')); x.onclick = () => { b.classList.add('gone'); setTimeout(() => { files.splice(files.indexOf(f), 1); drawFiles(); ready(); }, calm.matches ? 0 : 130); }; if (f.shown) b.style.animation = 'none'; f.shown = true; b.append(el('span', '', f.name), x); return b; }));
}
// Given by the blob: something you dropped on it, copied, or picked from the screen.
app.on('files', async (list) => {
  const kind = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif' };
  await add(list.map((f) => new File([f.text !== undefined ? f.text : Uint8Array.from(atob(f.data), (c) => c.charCodeAt(0))], f.name, { type: f.type || kind[f.name.split('.').pop().toLowerCase()] || '' })));
  if (files.length) { placeholder = 'What do you want to know about it?'; input.placeholder = placeholder; }
});
app.on('say', (text) => { log.append(el('div', 'msg note', text)); });
$('attach').onclick = () => $('pick').click();
$('pick').onchange = () => { add([...$('pick').files]); $('pick').value = ''; };
document.addEventListener('paste', (e) => { const list = [...e.clipboardData.files]; if (list.length) { e.preventDefault(); add(list); } });
let over = 0;
document.addEventListener('dragenter', (e) => { e.preventDefault(); if (state.view === 'chat' && [...e.dataTransfer.types].includes('Files')) { over++; body.classList.add('dropping'); } });
document.addEventListener('dragleave', () => { over = Math.max(0, over - 1); if (!over) body.classList.remove('dropping'); });
document.addEventListener('dragover', (e) => e.preventDefault());
document.addEventListener('drop', (e) => { e.preventDefault(); over = 0; body.classList.remove('dropping'); if (state.view === 'chat') add([...e.dataTransfer.files]); });

// --- Talking -------------------------------------------------------------------------------------------------------------
let said = '', heardIt = false;
function hearing(v) {
  $('composer').classList.toggle('hearing', v.on);
  $('heard').hidden = !v.on;
  $('heard').classList.toggle('wait', !v.text);
  const now = (v.text || '').trim() || (v.on === 'write' ? 'Writing it down' : v.ready ? 'Listening' : 'One moment');
  if (v.on && now !== said) { // the words that are new fade in, one after another
    const old = said.split(' '), all = now.split(' '); let same = 0; while (same < all.length && all[same] === old[same]) same++;
    const line = el('span'); line.append(all.slice(0, same).join(' ') + (same ? ' ' : ''));
    all.slice(same).forEach((w, i) => { const s = el('span', 'fresh', w + ' '); s.style.animationDelay = `${Math.min(i, 12) * 28}ms`; line.append(s); });
    $('heard').replaceChildren(line);
  }
  said = v.on ? now : '';
  $('talk').title = v.on ? 'Done' : 'Talk'; $('talk').setAttribute('aria-label', $('talk').title);
  if (!v.on) { $('talk').style.removeProperty('--loud'); if (heardIt && state.busy) $('screen').checked = false; } // sent with that question: not with the next one
  heardIt = !!v.on;
}
$('talk').onclick = () => app.send('talk', { screen: $('screen').checked });
$('talk').onpointerenter = () => { if (!state.voice.on) app.send('talk-near'); };
$('cancel').onclick = () => app.send('talk-cancel');
$('screen').onchange = () => { if (state.voice.on) app.send('talk-screen', $('screen').checked); };
app.on('loud', (v) => $('talk').style.setProperty('--loud', v.toFixed(2)));

app.send('ready');
