// The to-dos from Todoist: what is due, day by day. A press ticks it off, and a second press within a few seconds takes that
// back. Is Todoist not connected to your Claude account, then this says how.
function todoPage(box, send) {
  const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const known = new Map(), ring = ringOf(), day = make('div', 'daycard'), about = make('div'), head = make('b'), under = make('small'); let shape = ''; day.dataset.tint = 'green'; about.append(head, under); day.append(ring, about);
  const TINTS = { Earlier: 'red', Today: 'green', Tomorrow: 'blue' };
  const light = (row) => { for (const r of box.querySelectorAll('.do')) r.classList.toggle('hot', r === row); };
  box.addEventListener('pointerleave', () => light(null));
  const form = (id, type, label, hint) => { const f = make('form'), i = make('input'); f.id = id; i.type = type; i.placeholder = hint; i.setAttribute('aria-label', label); i.autocomplete = 'off'; i.spellcheck = false; f.append(i); return [f, i]; };
  const [add, what] = form('todo-new', 'text', 'New to-do', 'Add one, like “maths tomorrow at 5pm”');
  add.onsubmit = (e) => { e.preventDefault(); if (what.value.trim()) { send('todo-add', what.value); what.value = ''; } };
  const wrong = make('p', 'wrong'), again = make('button', 'clear', 'Read it again'); again.type = 'button'; again.onclick = () => send('todo-again');
  const help = make('div'), go = make('button', 'btn', 'Open Claude'), look = make('button', 'clear', 'Look again'); help.id = 'todo-help'; go.type = look.type = 'button'; go.onclick = () => send('link', 'https://claude.ai/settings/connectors'); look.onclick = () => send('todo-again');
  help.append(make('p', '', 'Your to-dos live in Todoist, and I get there through your Claude account. Connect Todoist there once, under Connectors.'), go, look);
  return (t, fresh) => {
    if (!t) return;
    again.textContent = look.textContent = t.busy ? 'Looking at your list' : 'Read it again'; again.disabled = look.disabled = t.busy; wrong.textContent = t.error; wrong.hidden = !t.error;
    if (!t.on) { if (shape !== 'help') { box.replaceChildren(help); shape = 'help'; } return; }
    const rows = [], was = new Set(known.keys());
    // How far today is: what you ticked off, out of everything that was due by now.
    const due = t.days.filter((d) => d.name === 'Today' || d.name === 'Earlier').flatMap((d) => d.rows), left = due.filter((r) => !r.done).length, did = (t.did || 0) + due.length - left, late = due.filter((r) => r.late && !r.done).length; if (due.length || t.did) { ring.set(did, did + left); head.textContent = left ? `${left} to go today` : 'Today is done'; under.textContent = left ? [late && `${late} late`, did && `${did} done`].filter(Boolean).join(', ') || 'None done yet' : 'Nothing left with today’s date.'; rows.push(day); }
    for (const d of t.days) { rows.push(make('h2', '', d.name)); for (const it of d.rows) {
      let r = known.get(it.id); was.delete(it.id);
      if (!r) { r = make('button', 'do'); r.type = 'button'; r.setAttribute('role', 'checkbox'); const i = make('i'); i.innerHTML = '<svg viewBox="0 0 24 24"><path d="m5 12.500 4.500 4.500L19 7.500"/></svg>'; r.append(i, make('span'), make('time')); r.onclick = () => send('todo-tick', it.id); r.onpointerenter = () => light(r); known.set(it.id, r); if (!fresh && shape === 'list') r.classList.add('come'); }
      r.classList.toggle('done', it.done); r.classList.toggle('late', it.late); r.setAttribute('aria-checked', it.done); r.dataset.tint = TINTS[d.name] || 'purple'; r.children[1].textContent = it.title; r.children[2].textContent = it.time; rows.push(r);
    } }
    for (const id of was) known.delete(id);
    if (!t.days.length) rows.push(make('div', 'none', t.busy ? 'Looking at your list' : t.error ? '' : 'Nothing to do this week.'));
    const at = document.activeElement === what; shape = 'list'; box.replaceChildren(...rows, wrong, add, again); if (at) what.focus();
  };
}
