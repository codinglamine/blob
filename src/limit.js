// Your Claude plan has a limit. When it is used up, Claude Code says so in its own way:
//   You've hit your 5-hour limit · resets 11:40am (Europe/London) · out of usage credits
// This reads until when that is, and says it in plain words. null: it is something else.
const clockIn = (zone, ms) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(ms).map((x) => [x.type, Number(x.value)])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute); };
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
function limitOf(why, now = Date.now()) {
  const text = String(why || ''); if (!/\b(?:hit|reached)\b.{0,40}\blimit\b|\busage limit\b|out of usage/i.test(text)) return null;
  const m = /\bresets?\s+(?:at\s+|on\s+)?(?:([a-z]{3})[a-z]*\s+(\d{1,2}),?\s+(?:at\s+)?)?(\d{1,2})(?::(\d\d))?\s*(am|pm)?\b(?:\s*\(([\w/+-]+)\))?/i.exec(text); let until = 0;
  if (m) {
    let zone = m[6]; try { clockIn(zone || undefined, now); } catch { zone = undefined; }
    const hour = (Number(m[3]) % (m[5] ? 12 : 24)) + (/pm/i.test(m[5] || '') ? 12 : 0), there = clockIn(zone, now), off = there - Math.floor(now / 60000) * 60000, d = new Date(there), month = m[1] ? MONTHS.indexOf(m[1].toLowerCase()) : -1;
    until = (month < 0 ? Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), hour, Number(m[4] || 0)) : Date.UTC(d.getUTCFullYear() + (month < d.getUTCMonth() ? 1 : 0), month, Number(m[2]), hour, Number(m[4] || 0))) - off;
    if (month < 0 && until <= now) until += 86400000;
  }
  const at = new Date(until), time = `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`, far = until - now > 20 * 3600000;
  return { until, text: `Your Claude limit is used up.${!until ? ' Try again later.' : ` It’s back ${far ? `on ${at.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })} ` : ''}at ${time}.`}` };
}
module.exports = { limitOf };
