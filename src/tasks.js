// Your to-dos, in your own Todoist. errand.js does the reaching; this keeps the list, and turns words into days and times.
// The Claude you talk to can't reach Todoist. It writes a mark, {{task Hand in maths | 2026-12-28 17:00}} or {{done 3}}, and this
// does it.
const { bare, dates } = require('./french');
const DAY = 864e5, WAIT = 4000; // ticked by mistake? this long you can take it back
const FRESH = 10 * 60000, USABLE = 3 * 3600000; // a list this new is not read again; one this new may still go along with a question
const ALL = '(overdue | 7 days | (no date & #Inbox))'; // late, this week, and what you once threw in without a day
const two = (n) => String(n).padStart(2, '0');
const midnight = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const ymd = (d) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
// "2026-12-28" is a day, "2026-12-28T17:00:00" a moment here, and with a Z behind it a moment in the world.
const read = (t) => { const m = /^(\d{4})-(\d\d)-(\d\d)(T[\d:.]+(?:Z|[+-]\d\d:?\d\d)?)?$/.exec(String(t || '')); if (!m) return [null, false]; const d = m[4] ? new Date(t) : new Date(+m[1], m[2] - 1, +m[3]); return Number.isNaN(+d) ? [null, false] : [d, !!m[4]]; };
const EVERY = /^every\s+(?!\s)[a-z0-9 ,:]{2,60}$/i; // "every monday at 17:00": Todoist works out the days itself
const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

// "maths homework tomorrow at 5pm": what, and when. Anything it isn't sure of stays in the words.
function whenOf(text, now = new Date()) {
  let rest = ` ${dates(text)} `, day = null, time = null;
  const again = new RegExp(`\\s(every\\s+(?:(?:other|2nd|second)\\s+)?(?:day|morning|evening|weekday|weekend|week|month|year|${DAYS.join('|')})(?:\\s+at\\s+\\d{1,2}(?:[:.]\\d\\d)?\\s*(?:am|pm)?)?)(?=[\\s,.!])`, 'i').exec(rest);
  if (again) return { title: rest.replace(again[0], ' ').replace(/\s+/g, ' ').trim() || text.trim(), due: null, timed: false, every: again[1].replace(/\s+/g, ' ').replace(/(\d)\.(\d)/, '$1:$2') };
  rest = rest.replace(/\s(?:at\s+)?(\d{1,2})(?:[:.](\d\d))?\s*(am|pm)(?=[\s,.!])|\s(?:at\s+)?(\d{1,2}):(\d\d)(?=[\s,.!])/i, (m, h, min, half, h2, min2) => {
    let a = Number(h ?? h2); const b = Number(min ?? min2 ?? 0); if (half) { if (a < 1 || a > 12) return m; a = (a % 12) + (/pm/i.test(half) ? 12 : 0); } if (a > 23 || b > 59) return m;
    time = [a, b]; return ' ';
  });
  rest = rest.replace(new RegExp(`\\s(?:(?:on|by|for|due)\\s+)?(?:(today|tonight|tomorrow)|(?:next\\s+)?(${DAYS.join('|')}))(?=[\\s,.!])`, 'i'), (m, near, name) => {
    day = midnight(now); if (near) { if (/tomorrow/i.test(near)) day.setDate(day.getDate() + 1); if (/tonight/i.test(near) && !time) time = [20, 0]; } else day.setDate(day.getDate() + ((DAYS.indexOf(name.toLowerCase()) - day.getDay() + 7) % 7 || 7));
    return ' ';
  });
  if (time && !day) { day = midnight(now); const at = new Date(day); at.setHours(...time); if (at <= now) day.setDate(day.getDate() + 1); } // five o'clock has been: tomorrow then
  if (day && time) day.setHours(...time);
  return { title: rest.replace(/\s+/g, ' ').replace(/\s+([,.!])/g, '$1').trim() || text.trim(), due: day, timed: !!time };
}

// The marks in an answer. A day that doesn't exist, or a moment nobody can mean, is left out.
function jobsIn(text) {
  const out = [];
  for (const m of text.matchAll(/\{\{\s*(?:task\s+([^}|]+?)\s*(?:\|\s*([^}]*?)\s*)?|done\s+(\d{1,3})\s*)\}\}/gi)) {
    if (m[3]) { out.push({ done: Number(m[3]) }); continue; }
    const w = /^(\d{4})-(\d\d)-(\d\d)(?:[ T](\d\d):(\d\d))?$/.exec(m[2] || ''), due = w ? new Date(+w[1], w[2] - 1, +w[3], +(w[4] || 0), +(w[5] || 0)) : null;
    if (w && (due.getDate() !== +w[3] || due.getMonth() !== w[2] - 1)) continue;
    const every = EVERY.test((m[2] || '').trim()) ? m[2].trim().replace(/\s+/g, ' ') : '';
    out.push({ title: m[1].replace(/\s+/g, ' ').trim().slice(0, 200), due, timed: !!(w && w[4]), ...(every ? { every } : null) });
  }
  return out.slice(0, 12);
}
// Is this about things to do? Only then does Claude get to see your list, and may it change something in it.
const FAIRE = /\b(?:taches?|rappel(?:le|s)?(?:-moi)?|todoist|ma liste|n'oublie pas|a faire|(?:je|on) (?:dois|doit)|il faut que je|devoirs?|echeance|coche|ajoute(?:-moi)?|planifie|ma (?:journee|semaine))\b/;
const taskish = (text) => FAIRE.test(bare(text)) || /\b(?:to-?\s?dos?|tasks?|remind(?:er|ers)?|todoist|due|agenda|list|don[’']?t (?:let me )?forget|tick(?:ed)? (?:it |that |the )?off|(?:have|got|need|left) to do|i (?:have|need) to|on (?:today|tomorrow)|homework|deadline|plan my|my (?:day|week)|add (?:it|that|this|a|an))\b/i.test(text);

class Tasks {
  constructor({ errand, tell = () => {}, now = () => new Date(), store = null }) { this.ticked = (store && store.read('ticked.json')) || {}; Object.assign(this, { errand, tell, now, store, list: [], loose: [], going: new Map(), rang: new Set(), at: 0, busy: null, error: '', on: true }); }
  one(t) { const [due, timed] = read(t.dueDate); return { id: String(t.id), title: String(t.content || '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').slice(0, 300), due, timed }; }
  put(all) { this.list = all.filter((t) => t.due).sort((a, b) => a.due - b.due); this.loose = all.filter((t) => !t.due).slice(0, 30); }
  get old() { return Date.now() - this.at > FRESH; }
  // Asked again while it is reading: the same reading.
  load(now) {
    if (this.busy) return this.busy; if (!now && !this.old) return Promise.resolve();
    this.busy = this.errand.do_('find-tasks', { filter: ALL, limit: 100 }).then((r) => { const seen = new Set(); this.put((Array.isArray(r.tasks) ? r.tasks : []).filter((t) => t && t.id && !seen.has(t.id) && seen.add(t.id)).map((t) => this.one(t))); this.at = Date.now(); this.on = true; this.error = ''; }, (e) => { this.error = e.message; if (e.off) this.on = false; })
      .then(() => { this.busy = null; this.tell(); });
    this.tell(); return this.busy;
  }
  // For a question. Reading takes two to four seconds. Is there a list from this morning, then the new one only gets a moment to come,
  // and otherwise the one from this morning goes along, with its time beside it (story). The new one comes in all the same.
  ready(moment = 900, most = 15000) {
    if (!this.old) return Promise.resolve(); let clock = 0;
    return Promise.race([this.load(), new Promise((done) => { clock = setTimeout(done, Date.now() - this.at < USABLE ? moment : most); })]).finally(() => clearTimeout(clock));
  }
  async add(jobs) {
    const list = [].concat(jobs), r = await this.errand.do_('add-tasks', { tasks: list.map(({ title, due, timed, every }) => ({ content: title, ...(every ? { dueString: every } : due ? { dueString: ymd(due) + (timed ? ` ${two(due.getHours())}:${two(due.getMinutes())}` : '') } : null) })) }), made = Array.isArray(r.tasks) ? r.tasks : [];
    this.on = true; if (made.length !== list.length || made.some((t) => !t.id) || list.some((j) => j.every)) { this.at = 0; return this.load(true); }
    this.put([...this.list, ...made.map((t, i) => ({ id: String(t.id), title: list[i].title, due: list[i].due || null, timed: !!list[i].timed })), ...this.loose]); this.tell();
  }
  // Ticked: it waits a moment, so that a slip can be taken back, and only then tells Todoist.
  tick(id) {
    if (this.going.has(id)) { clearTimeout(this.going.get(id)); this.going.delete(id); return this.tell(); }
    if (!this.find(id)) return;
    this.going.set(id, setTimeout(() => this.send(id), WAIT)); this.tell();
  }
  get did() { return this.ticked.day === ymd(this.now()) ? this.ticked.n || 0 : 0; } // how many you ticked off today, here
  find(id) { return [...this.list, ...this.loose].find((t) => t.id === id); }
  async send(...ids) {
    ids = ids.filter((id) => { clearTimeout(this.going.get(id)); return this.find(id); }); if (!ids.length) return; const names = ids.map((id) => `“${this.find(id).title}”`).join(' and ');
    try { const r = await this.errand.do_('complete-tasks', { ids }), not = (Array.isArray(r.failures) ? r.failures : []).map((f) => String((f && (f.item || f.id)) || f)); this.list = this.list.filter((x) => !ids.includes(x.id) || not.includes(x.id)); this.loose = this.loose.filter((x) => !ids.includes(x.id) || not.includes(x.id)); this.error = not.length ? `${names}: not ticked off in Todoist. Try again.` : ''; this.ticked = { day: ymd(this.now()), n: this.did + ids.length - not.length }; if (this.store) this.store.write('ticked.json', this.ticked); }
    catch (e) { this.error = `${names}: not ticked off. ${e.message}`; }
    for (const id of ids) this.going.delete(id); this.tell();
  }
  // What is due right now, each one once: also what you put in Todoist on your phone. Ten minutes ago is still worth saying, after that it isn't.
  ringing() {
    const now = +this.now(), out = this.list.filter((t) => t.timed && +t.due <= now && now - t.due < 600000 && !this.rang.has(t.id + +t.due) && !this.going.has(t.id));
    for (const t of out) this.rang.add(t.id + +t.due); return out;
  }
  flush() { return this.send(...this.going.keys()); } // the app closes: nothing you ticked gets lost
  get today() { const end = +midnight(this.now()) + DAY; return this.list.filter((t) => +t.due < end && !this.going.has(t.id)); }
  // For the page: rows under the day they are for.
  rows() {
    const now = this.now(), day = +midnight(now), row = (t) => ({ id: t.id, title: t.title, time: t.timed ? `${two(t.due.getHours())}:${two(t.due.getMinutes())}` : '', done: this.going.has(t.id), late: !!t.due && (t.timed ? t.due < now : +t.due < day) }), out = [];
    const name = (d) => { const n = Math.round((+midnight(d) - day) / DAY); return n < 0 ? 'Earlier' : n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }); };
    for (const t of this.list) { const d = name(t.due); if (!out.length || out[out.length - 1].name !== d) out.push({ name: d, rows: [] }); out[out.length - 1].rows.push({ ...row(t), ...(d === 'Earlier' ? { time: t.due.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) } : null) }); }
    if (this.loose.length) out.push({ name: 'No date', rows: this.loose.map(row) });
    return out;
  }
  // For Claude: numbered, so that it can say which one. It holds the same numbers until the next question.
  story() {
    this.told = [...this.list, ...this.loose].slice(0, 40); const at = new Date(this.at);
    return (this.old ? `(as it was at ${two(at.getHours())}:${two(at.getMinutes())}; it is being read again)\n` : '') + (this.told.length ? this.told.map((t, i) => `${i + 1}. ${t.title}${t.due ? ` (${t.due.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}${t.timed ? ` ${two(t.due.getHours())}:${two(t.due.getMinutes())}` : ''})` : ' (no date)'}`).join('\n') : 'Nothing is on it.');
  }
  async work(jobs) {
    for (const j of jobs) if (j.done) { const t = this.told && this.told[j.done - 1]; if (t && !this.going.has(t.id)) this.tick(t.id); }
    const more = jobs.filter((j) => !j.done); if (more.length) await this.add(more);
  }
}
module.exports = { Tasks, whenOf, jobsIn, taskish, ymd };
