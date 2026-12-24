// Timers and reminders. Claude can't set one itself: it writes a mark at the end of its answer, {{timer 1500 | Take a
// break}}, and this reads it. They are kept on disk, so one that was due while the PC was off still comes, a little late.
const MARK = /\{\{\s*timer\s+(off|\d+)\s*(?:\|([^}]*))?\}\}/gi;
const MOST = 20, LONGEST = 30 * 86400; // a month

// The marks in an answer: how many seconds, and what for. 'off' takes all timers away.
function timersIn(text) {
  return [...text.matchAll(MARK)].map((m) => (m[1].toLowerCase() === 'off' ? { off: true } : { in: Number(m[1]), text: (m[2] || '').trim().slice(0, 120) || 'Time is up.' })).filter((t) => t.off || (t.in >= 1 && t.in <= LONGEST)).slice(0, 5);
}

class Clock {
  constructor({ store, ring, tell = () => {}, now = Date.now }) { Object.assign(this, { store, ring, tell, now }); this.list = (Array.isArray(store.read('timers.json')) ? store.read('timers.json') : []).filter((t) => t && Number.isFinite(t.at) && typeof t.text === 'string'); this.timer = 0; }
  start() { this.wind(); }
  take(marks) { for (const m of marks) { if (m.off) this.list = []; else if (this.list.length < MOST) this.list.push({ id: Math.random().toString(36).slice(2, 9), at: this.now() + m.in * 1000, text: m.text }); } if (marks.length) this.save(); }
  drop(id) { this.list = this.list.filter((t) => t.id !== id); this.save(); }
  save() { this.list.sort((a, b) => a.at - b.at); this.store.write('timers.json', this.list); this.wind(); this.tell(); }
  // One alarm, for the first of them. The PC may have slept in between, so it looks again at least every minute.
  wind() {
    clearTimeout(this.timer);
    if (!this.list.length) return;
    this.timer = setTimeout(() => {
      const due = this.list.filter((t) => t.at <= this.now() + 50);
      if (due.length) { this.list = this.list.filter((t) => !due.includes(t)); this.save(); for (const t of due) this.ring(t, this.now() - t.at > 90000); } else this.wind();
    }, Math.max(0, Math.min(60000, this.list[0].at - this.now())));
    if (this.timer.unref) this.timer.unref();
  }
}

module.exports = { Clock, timersIn };
