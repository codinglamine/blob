// Something it suggests by itself, a few times a day at most. Nothing is asked of Claude for this and it doesn't look at your screen:
// it goes by what is on this PC already, your calendar, your to-do list and your morning brief. Only when you tap it, Claude hears of it.
const two = (n) => String(n).padStart(2, '0'), tidy = (t, n = 70) => { const s = String(t || '').replace(/[{}<>|\s]+/g, ' ').trim(); return s.length > n ? s.slice(0, n).replace(/\s+\S*$/, '') + '…' : s; };
const GAP = 45 * 60000, MOST = 5;
// had: what it said already, { id: when }. events: [{ start, end, title, allDay }], tasks: [{ id, title, day }], brief: as Ridge gives it.
function nudge({ now = new Date(), events = [], tasks = [], brief = null, had = {}, helpers = true }) {
  const t = +now, today = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`, given = Object.values(had).filter((x) => new Date(x).toDateString() === now.toDateString()), last = Math.max(0, ...given), fresh = (id) => !had[id];
  // The next thing in your calendar, ten minutes before: this one may come between the others.
  const soon = events.filter((e) => e && !e.allDay && e.start - t > 4 * 60000 && e.start - t <= 11 * 60000).sort((a, b) => a.start - b.start)[0];
  if (soon && tidy(soon.title)) { const id = `event ${soon.start} ${tidy(soon.title)}`, at = new Date(soon.start), name = tidy(soon.title); if (fresh(id)) return { id, text: `${name} in ${Math.round((soon.start - t) / 60000)} minutes.`, chips: [{ text: 'What do I need?', ask: `“${name}” starts at ${two(at.getHours())}:${two(at.getMinutes())}. What do I need for it, and what is worth doing before it starts?` }] }; }
  if (given.length >= MOST || t - last < GAP) return null; const h = now.getHours();
  const offers = brief && brief.day === today && Array.isArray(brief.items) ? brief.items.filter((x) => x.in === 'offers' && !x.done) : [], n = Math.min(3, offers.length);
  if (helpers && n && h >= 7 && h < 15 && fresh(`plate ${today}`)) return { id: `plate ${today}`, text: n === 1 ? 'There’s one thing I can take off your plate today.' : `There are ${n} things I can take off your plate today.`, chips: [{ text: 'Show me', do: 'plate' }] };
  const late = tasks.filter((x) => x && x.day && x.day < today).sort((a, b) => (a.day < b.day ? -1 : 1))[0];
  if (late && h >= 14 && h < 21 && fresh(`late ${late.id} ${today}`) && !Object.keys(had).some((k) => k.startsWith('late ') && k.endsWith(today))) return { id: `late ${late.id} ${today}`, text: `“${tidy(late.title, 60)}” was for ${new Date(`${late.day}T12:00`).toLocaleDateString('en-GB', { weekday: 'long' })}. Shall we get it out of the way?`, chips: [{ text: 'Help me with it', ask: `Help me get this to-do done now: “${tidy(late.title, 120)}”` }] };
  return null;
}
// The cards for what your morning brief offers to do. from: the accounts a helper may read in for it.
const plateOf = (brief, from) => (brief && Array.isArray(brief.items) ? brief.items : []).filter((x) => x.in === 'offers' && !x.done).slice(0, 3).map((x) => ({ name: tidy(x.title, 60), what: tidy(x.note, 160) || 'From your morning brief.', from, task: `This was offered in their morning brief: “${tidy(x.title, 200)}”. ${tidy(x.note, 300)}\nPrepare it completely, so that they only have to look at it and say yes.` }));
const keep = (had, now = Date.now()) => Object.fromEntries(Object.entries(had || {}).filter(([, at]) => now - at < 3 * 864e5));
module.exports = { nudge, plateOf, keep };
