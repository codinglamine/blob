// The settings page. Each row says which setting it is (src/store.js knows what each may be); a change is sent at once and
// the blob changes while you look at it.
const NAMES = { blue: 'Blue', teal: 'Teal', green: 'Green', yellow: 'Yellow', red: 'Red', pink: 'Pink', purple: 'Purple', grey: 'Grey' };
const SHAPE_NAMES = { drop: 'Drop', pebble: 'Pebble', bean: 'Bean', puddle: 'Puddle', clover: 'Clover', flower: 'Flower' };
const WEAR_NAMES = { beret: 'Beret', bow: 'Bow tie', glasses: 'Glasses', phones: 'Headphones', shades: 'Sunglasses', tache: 'Moustache' };
const MANNER_SAYS = { sunny: 'Warm and light.', cheeky: 'Dry, with a joke now and then.', calm: 'Few words, no jokes.' };
const MODEL_SAYS = { quick: 'Claude Haiku: the fastest, for small questions.', balanced: 'Claude Sonnet: quick, and good at exercises.', best: 'Claude Opus: the strongest. Slower, and it uses your limit faster.' };
const keyName = (k) => (k ? k.split('+').map((p) => ({ Control: 'Ctrl', Super: 'Win' }[p] || p)).join(' + ') : 'None');

function settingsPage(box, send) {
  const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const set = (name, value) => send('set', { name, value });
  const update = []; // one small function per row: puts the row as the settings are
  let group = null;
  const title = (text) => { box.append(make('h2', '', text)); group = make('div', 'group'); box.append(group); };
  const line = (name, less, col) => {
    const l = make('div', 'line' + (col ? ' col' : '')), g = make('div', 'grow'); g.append(make('div', '', name));
    const under = make('div', 'less', less || ''); under.hidden = !less; g.append(under); l.append(g); group.append(l);
    return { l, under };
  };
  const toggle = (id, name, less) => {
    const { l, under } = line(name, typeof less === 'function' ? ' ' : less), i = make('input', 'switch'); i.type = 'checkbox'; i.setAttribute('aria-label', name);
    i.onchange = () => set(id, i.checked); l.append(i); update.push((s) => { i.checked = s[id]; if (typeof less === 'function') under.textContent = less(); });
    return l;
  };
  // For one of Ridge or the notch, two other programs: only there when that one has been seen on this PC.
  const only = (friend, ...what) => { const row = toggle(...what); update.push(() => { row.style.display = state && state.friends && state.friends[friend] ? '' : 'none'; }); };
  const choose = (id, name, options, says, col) => {
    const { l, under } = line(name, says ? ' ' : '', col), seg = make('div', 'seg'); seg.setAttribute('role', 'radiogroup'); seg.setAttribute('aria-label', name);
    const all = Object.entries(options).map(([v, text]) => { const b = make('button', '', text); b.type = 'button'; b.setAttribute('role', 'radio'); b.onclick = () => set(id, v); seg.append(b); return [v, b]; });
    l.append(seg); slidePill(seg, '.on', 240);
    update.push((s) => { for (const [v, b] of all) { b.classList.toggle('on', s[id] === v); b.setAttribute('aria-checked', s[id] === v); } if (says) under.textContent = says[s[id]]; }); return l;
  };
  const button = (name, less, text, act) => { const { l } = line(name, less), b = make('button', 'btn', text); b.type = 'button'; b.onclick = act; l.append(b); return b; };

  title('Look');
  { const { l } = line('Colour', '', true), row = make('div', 'picks');
    const all = Object.entries(NAMES).map(([c, name]) => { const b = make('button'), i = make('i'); b.type = 'button'; b.title = name; b.setAttribute('aria-label', name); i.style.setProperty('--c', BLOB_COLORS[c]); b.append(i); b.onclick = () => set('color', c); row.append(b); return [c, b]; });
    const own = make('label', 'own'), pick = make('input'); own.title = 'Any colour'; pick.type = 'color'; pick.setAttribute('aria-label', 'Any colour'); own.append(make('i'), pick); row.append(own);
    pick.oninput = () => { set('custom', pick.value); set('color', 'custom'); };
    l.append(row); slidePill(row, '.on', 240);
    update.push((s) => { for (const [c, b] of all) b.classList.toggle('on', s.color === c); own.classList.toggle('on', s.color === 'custom'); own.classList.toggle('set', s.color === 'custom'); own.style.setProperty('--c', s.custom); if (document.activeElement !== pick) pick.value = s.custom; }); }
  { const { l } = line('Shape', '', true), row = make('div', 'picks');
    const all = Object.entries(SHAPE_NAMES).map(([shape, name]) => { const b = make('button'); b.type = 'button'; b.title = name; b.setAttribute('aria-label', name); b.onclick = () => set('shape', shape); row.append(b); return [shape, b]; });
    let drawn = '';
    l.append(row); slidePill(row, '.on', 240);
    update.push((s) => { const now = [s.color, s.custom].join(); if (now !== drawn) { drawn = now; for (const [shape, b] of all) b.innerHTML = blobSvg({ ...s, shape, wear: [], shades: false, tache: false }, 24); } for (const [shape, b] of all) b.classList.toggle('on', s.shape === shape); }); }
  choose('size', 'Size', { s: 'Small', m: 'Medium', l: 'Large' });
  { const { l } = line('Wears', 'As much of it at once as you like.', true), row = make('div', 'picks');
    const all = Object.entries(WEAR_NAMES).map(([w, name]) => { const b = make('button'); b.type = 'button'; b.title = name; b.setAttribute('aria-label', name); b.onclick = () => { const on = state.settings.wear, not = { glasses: 'shades', shades: 'glasses' }[w]; set('wear', on.includes(w) ? on.filter((x) => x !== w) : [...on.filter((x) => x !== not), w]); }; row.append(b); return [w, b]; });
    let was = '';
    row.classList.add('many'); l.append(row);
    update.push((s) => { const now = [s.color, s.custom, s.shape].join(); if (now !== was) { was = now; for (const [w, b] of all) b.innerHTML = blobSvg({ ...s, wear: [w], shades: w === 'shades', tache: w === 'tache' }, 24); } for (const [w, b] of all) { b.classList.toggle('on', s.wear.includes(w)); b.setAttribute('aria-pressed', s.wear.includes(w)); } }); }
  toggle('dress', 'Dresses for the job', 'Glasses to read, headphones to listen, a nightcap to sleep.');
  choose('theme', 'Panel', { system: 'Auto', light: 'Light', dark: 'Dark' });
  choose('panel', 'Panel size', { m: 'Regular', l: 'Large' });
  choose('button', 'Send button', { plain: 'Plain', blob: 'Blob’s colour' });

  title('Character');
  choose('character', 'What he’s like', { sunny: 'Sunny', cheeky: 'Cheeky', calm: 'Calm' }, MANNER_SAYS, true);
  toggle('chatty', 'Says things by himself', 'A line in a bubble now and then: when you’re back, when it’s late.');
  toggle('suggest', 'Suggests things', 'What to ask next, and a few times a day a bubble about your calendar or your list. He doesn’t look at your screen for this.');
  choose('roam', 'Moves around', { off: 'Off', some: 'A little', lots: 'A lot' }, { off: 'He stays where you put him.', some: 'Now and then he goes for a stroll, close to where you put him.', lots: 'He strolls along the whole edge of your screen.' }, true);

  title('Answers');
  choose('model', 'Claude', { quick: 'Quick', balanced: 'Balanced', best: 'Best' }, MODEL_SAYS, true);
  toggle('plan', 'Only my Claude plan', 'Leaves out an API key that is set on this PC, so that nothing costs extra.');
  toggle('steps', 'Explain in small steps', 'One piece at a time, slowly, with a question or a small exercise after each.');
  toggle('hints', 'Hints first', 'On an exercise he gives hints, one at a time, and the answer last.');
  toggle('helpers', 'Agents', '“Find me three good microphones meanwhile”: a second Claude does it while you go on. Two at a time at most. They only read, and anything they want to send or change comes to you first. They use up your Claude limit faster than a question does.');
  button('Your own notes', 'How he should help you, in your words.', 'Open', () => send('notes'));

  title('Your day');
  button('Todoist', 'Your to-dos and reminders, through your Claude account.', 'Open', () => send('view', 'todo'));

  toggle('accounts', 'Your accounts', () => {
    const a = state && state.accounts, on = a && a.on.length ? a.on.join(', ') : 'The ones you connected to Claude, such as Notion and Gmail';
    return `${on}. Blob looks something up there when you ask for something of yours. He can also make, change and delete there. Before he does, he shows you exactly what, and waits for your yes. He can’t pay.${a && a.off.length ? ` Not signed in: ${a.off.join(', ')}.` : ''}`;
  });
  toggle('hands', 'Use your screen', 'Ask for something in a program or on a site, and he clicks and types for you with a blue mouse of his own, in one window. Yours stays free, so you can go on. Click him to stop. Some things only listen to a real mouse: then he asks to borrow yours, and Esc or moving it stops him. He asks before he sends, deletes, posts or installs. He never pays and never fills in a password. A picture of that window goes to Claude at every step, and that uses a good part of your plan. Opening programs works without this.');
  toggle('files', 'Your files', 'He can find, open, move and rename files in Desktop, Documents, Downloads, Pictures, Music and Videos, and put them in the Recycle Bin. You see every file first. “Put it back” undoes the last time. Names, sizes and dates go to Claude, never what is in a file.');
  toggle('here', 'Where you are', 'For “a florist near me”. Windows says where this PC is, only when you ask for something near you. OpenStreetMap, the free map, gets the spot to about a hundred metres. Claude only hears how far things are. Off: name the town yourself.');
  only('notch', 'calendar', 'Calendar', 'From the notch. The names and times of what is planned go to Claude when you ask about your day, and only then.');

  title('Talking');
  toggle('sendTalk', 'Send when you stop talking', 'Off: the words wait in the box, so you can change them.');
  choose('aloud', 'Answers out loud', { off: 'Never', talk: 'When I talk', always: 'Always' }, { off: 'He only writes.', talk: 'When you ask out loud, he answers out loud.', always: 'Also when you type.' }, true);
  choose('who', 'His voice', { michael: 'Michael', george: 'George', paul: 'Paul', eve: 'Eve', jane: 'Jane', vera: 'Vera' }, null, true);
  { const row = choose('french', 'His voice in French', { own: 'His own', windows: 'Windows' }, { own: 'The same person as in English. Heavy: it takes over a gigabyte of memory while you talk.', windows: 'Light, and there at once, but another voice.' }, true); update.push(() => { row.style.display = state && state.friends && state.friends.french ? '' : 'none'; }); }
  toggle('sounds', 'Small sounds', 'A drop when he listens and when he got you, and soft bubbles while he thinks about what you said.');
  toggle('hey', 'Listen for “hey Blob”', 'Always ready, with the microphone open. It takes about 0.9 GB of memory all day. What he hears stays on this PC.');
  toggle('goOn', 'Keep the conversation going', 'He listens again after every answer, so you can just reply. Say “stop” or “thanks” to end it.');

  title('Shortcuts');
  for (const [id, name] of [['openKey', 'Open and close'], ['talkKey', 'Talk']]) {
    let wait = false, note;
    const b = button(name, ' ', '', () => { wait = true; b.classList.add('wait'); b.textContent = 'Press keys'; send('keys-off'); });
    b.classList.add('key'); note = b.previousSibling.querySelector('.less'); note.hidden = true;
    const done = (value) => { wait = false; b.classList.remove('wait'); send('keys-on'); if (value !== undefined) set(id, value); else b.textContent = b.dataset.key; };
    b.addEventListener('blur', () => { if (wait) done(); });
    b.addEventListener('keydown', (e) => {
      if (!wait) return;
      e.preventDefault(); e.stopPropagation();
      if (e.key === 'Escape') return done();
      if (e.key === 'Backspace' || e.key === 'Delete') return done('');
      const main = /^Key[A-Z]$/.test(e.code) ? e.code.slice(3) : /^Digit\d$/.test(e.code) ? e.code.slice(5) : e.code === 'Space' ? 'Space' : /^F\d{1,2}$/.test(e.code) ? e.code : '';
      const mods = [e.ctrlKey && 'Control', e.altKey && 'Alt', e.shiftKey && 'Shift', e.metaKey && 'Super'].filter(Boolean);
      if (main && mods.some((m) => m !== 'Shift')) done([...mods, main].join('+'));
    });
    update.push((s, more) => { b.dataset.key = keyName(s[id]); if (!wait) b.textContent = b.dataset.key; const taken = more.taken && more.taken.includes(id); note.hidden = !taken; note.textContent = taken ? 'Another app has this one. Pick another.' : ''; });
  }

  title('Blob');
  toggle('hover', 'Menu when you point at him', 'Off: right-click him for the menu.');
  only('ridge', 'ridge', 'Side panel in Ridge', 'In Ridge, a click opens Claude at the side, and Blob goes into it.');
  toggle('login', 'Start with Windows');
  { const b = button('What’s new', ' ', 'Open', () => send('view', 'news')), under = b.previousSibling.querySelector('.less'); update.push((s, more) => { under.textContent = `You have version ${more.version}.`; }); }
  toggle('updates', 'Look for a newer version', 'He asks GitHub once a day and tells you when there is one. Nothing about you goes along.');
  button('Place', 'Drag him anywhere. This puts him back in his corner.', 'Put back', () => send('home'));
  button('Set up', 'Claude Code, signing in, and what he needs to hear you.', 'Open', () => send('setup'));
  button('Restart', 'When something is stuck. He is back in a few seconds, with your chats.', 'Restart', () => send('restart'));
  button('Quit', 'He comes back the next time you start him.', 'Quit', () => send('quit'));
  box.append(make('p', 'foot', 'Claude answers, through Claude Code, the way you signed in there. Two other models run on this PC only: Parakeet writes down what you say, and Pocket TTS is his voice. What you ask, and a picture of your screen when you ask for one, goes to Claude. So does your to-do list, but only when you ask about it. Your voice, your chats and these settings stay here.'));

  return (s, more) => update.forEach((f) => f(s, more));
}
