// Your day: what is in your calendar. The notch has it, and gives only names and times. It goes to Claude with a question that is
// about your day or week, and with no other. "The weather today" or "a class in Python" is not about your day.
const WHEN = '(?:today|tonight|tomorrow|(?:this|the|next) (?:day|week|weekend|morning|afternoon|evening)|(?:on |this |next )?(?:mon|tues|wednes|thurs|fri|satur|sun)day)';
const MINE = [
  /\bmy (?:whole |next )?(?:day|week|weekend|morning|afternoon|evening|calendar|schedule|agenda|timetable|plans?|event|meeting|appointment|class|lesson)\b/i,
  /\b(?:calendar|agenda)\b/i, /\bfree time\b/i, /\b(?:am i|i[’']?m|will i be|when am i|are we) (?:\w+ )?(?:free|busy)\b/i,
  new RegExp(`\\b(?:do i have|have i got|did i plan|i have|i[’']ve got|i got)\\b.*\\b(?:${WHEN}|planned|next|class|lesson|meeting|appointment)\\b`, 'i'),
  new RegExp(`\\bwhat(?:[’']?s| is| do i| am i)\\b(?=.*\\b(?:on|up|next|planned|happening|do|doing|have)\\b)(?!.*\\b(?:news|weather|score|price)\\b).*\\b${WHEN}\\b`, 'i'),
  new RegExp(`\\b${WHEN}\\b.*\\b(?:look(?:s|ing)?|structured|organi[sz]ed|planned)\\b`, 'i'), new RegExp(`\\b(?:plan|structure|organi[sz]e)\\b.*\\b${WHEN}\\b`, 'i'),
];
const MORE = new RegExp(`^\\W*(?:and |what about |how about |ok(?:ay)? |so )*(?:and |what about |how about )?(?:${WHEN}|after that|before that|then|later|in the (?:morning|afternoon|evening))\\W*$`, 'i');
// before: the question before this one was about your day too, so "and tomorrow?" is as well.
const dayish = (text, before = false) => { const t = String(text || ''); return MINE.some((m) => m.test(t)) || (before && MORE.test(t)); };

const two = (n) => String(n).padStart(2, '0'), clock = (ms) => { const d = new Date(ms); return `${two(d.getHours())}:${two(d.getMinutes())}`; };
// For Claude: a line for every day, in order. An event that began yesterday is still there today.
function dayStory(events, now = new Date()) {
  const list = (Array.isArray(events) ? events : []).filter((e) => e && Number.isFinite(e.start) && Number.isFinite(e.end)).sort((a, b) => b.allDay - a.allDay || a.start - b.start), out = [];
  for (let i = 0; i < 8; i++) {
    const from = +new Date(now.getFullYear(), now.getMonth(), now.getDate() + i), to = +new Date(now.getFullYear(), now.getMonth(), now.getDate() + i + 1), day = new Date(from);
    const here = list.filter((e) => e.start < to && Math.max(e.end, e.start + 1) > from).map((e) => { const name = String(e.title || '').replace(/[{}<>\s]+/g, ' ').trim().slice(0, 120) || 'No name'; return e.allDay ? `all day: ${name}` : `${e.start < from ? 'since the day before' : clock(e.start)}${e.end > e.start ? `-${e.end > to ? 'the next day' : clock(e.end)}` : ''} ${name}`; });
    if (here.length || i < 2) out.push(`${day.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}${i === 0 ? ' (today)' : i === 1 ? ' (tomorrow)' : ''}: ${here.join('; ') || 'nothing'}`);
  }
  return out.join('\n');
}
module.exports = { dayish, dayStory };
