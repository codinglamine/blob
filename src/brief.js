// Your morning brief, the page in Ridge. Ridge keeps it; over the line between the two (door.js) Blob can read it and change it:
// tick something off, take it out, write it differently, add something. So you can talk about your day with the brief in front of you.
//
// It goes to Claude with a question about it, or while you have it open. Each thing in it gets a number (b1, b2 ...), and Claude
// answers with marks:  {{brief done b3}}  {{brief undo b3}}  {{brief drop b5}}  {{brief change b2 | title | note}}
//                      {{brief add needs | title | note}}
const { bare } = require('./french');
const briefish = (t) => /\b(?:morning|daily|my|the|this)\s+brief(?:ing)?\b|\bbrief(?:ing)?\s+(?:page|today)\b/i.test(String(t || '')) || /\b(?:mon|le|du|ce) (?:brief|briefing|point du matin|resume du matin)\b/.test(bare(t));
const PARTS = { start: 'The one thing to start with', today: 'Today, hour by hour', needs: 'Needs them', did: 'What the daily agent did', offers: 'What it offers to do', coming: 'Coming up' };
const tidy = (t, n) => String(t || '').replace(/[{}<>|\s]+/g, ' ').trim().slice(0, n);

// b: { day, today, one, items: [{ id, in, title, note, time, due, task, done }] }, as Ridge gives it.
function briefStory(b) {
  const out = [`For ${b.day}${b.day === b.today ? '' : `, which is not today (${b.today})`}. ${tidy(b.one, 240)}`]; let part = '';
  b.items.slice(0, 90).forEach((x, i) => {
    if (x.in !== part) { part = x.in; out.push(`${PARTS[part] || part}:`); }
    out.push(`b${i + 1} ${[x.time, tidy(x.title, 120)].filter(Boolean).join(' ')}${x.note ? ` (${tidy(x.note, 200)})` : ''}${x.due ? `, due ${x.due}` : ''}${x.task ? ', in Todoist' : ''}${x.done ? ', DONE' : ''}`);
  });
  return out.join('\n');
}
// What Claude wants changed, as Ridge understands it. items: the same list, for the numbers.
function changesIn(text, items = []) {
  const out = [];
  for (const [, how, rest] of String(text || '').matchAll(/\{\{\s*brief\s+(done|undo|drop|change|add)\s+([^{}]+?)\s*\}\}/gi)) {
    const [first, title, note] = rest.split('|').map((t) => tidy(t, 420)), what = how.toLowerCase(); if (out.length > 19) break;
    if (what === 'add') { const to = first.toLowerCase().replace(/s$/, ''), part = { need: 'needs', today: 'today', coming: 'coming' }[to]; if (part && title) out.push({ what, in: part, title: title.slice(0, 120), note: (note || '').slice(0, 160) }); continue; }
    for (const [, n] of first.matchAll(/\bb?(\d{1,2})\b/gi)) { const it = items[n - 1]; if (it && (what !== 'change' || title)) out.push({ what, id: it.id, name: it.title, ...(what === 'change' ? { title: title.slice(0, 120), ...(note === undefined ? null : { note: note.slice(0, 160) }) } : null) }); }
  }
  return out;
}
const inShort = (list) => list.map((c) => ({ done: `Done: ${c.name}`, undo: `Not done yet: ${c.name}`, drop: `Taken out: ${c.name}`, change: `${c.name} becomes ${c.title}`, add: `New: ${c.title}` })[c.what]).join('\n');
module.exports = { briefish, briefStory, changesIn, inShort };
