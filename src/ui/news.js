// What's new: every version and what changed in it, newest first. The ones since you last looked have a mark.
function newsPage(box, send) {
  const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  let was = '';
  return (n, friends) => {
    if (!n) return; const key = JSON.stringify([n, friends]); if (key === was) return; was = key;
    const rows = []; let day = '';
    if (n.out) { const o = make('div', 'out'), g = make('div', 'grow'), b = make('button', 'btn', 'Get it'); b.type = 'button'; b.onclick = () => send('link', n.get); g.append(make('b', '', `Blob ${n.out} is out`), make('span', '', `You have ${n.version}.`)); o.append(g, b); rows.push(o); }
    for (const r of n.list) {
      if (r.day !== day) { day = r.day; rows.push(make('h2', '', new Date(`${day}T12:00`).toLocaleDateString([], { day: 'numeric', month: 'long', year: 'numeric' }))); }
      const a = make('article', r.v.endsWith('.0') ? '' : 'small'), h = make('h3'), ul = make('ul'); h.append(make('span', '', r.title)); if (r.fresh) h.append(make('i', '', 'New')); h.append(make('time', '', r.v));
      for (const t of r.new) ul.append(make('li', '', t)); a.append(h, ul); rows.push(a);
    }
    if (!friends || !friends.ridge || !friends.notch) rows.push(make('p', 'foot', 'Ridge, a browser, and the notch are two other programs by the same maker. Without them, their parts are simply not there.'));
    box.replaceChildren(...rows);
  };
}
