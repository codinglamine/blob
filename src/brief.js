// Your morning brief, the page in Ridge. Ridge keeps it; over the line between the two (door.js) Blob can read it and change it:
// tick something off, take it out, write it differently, add something. So you can talk about your day with the brief in front of you.
//
// It goes to Claude with a question about it, or while you have it open. Each thing in it gets a number (b1, b2 ...), and Claude
// answers with marks:  {{brief done b3}}  {{brief undo b3}}  {{brief drop b5}}  {{brief change b2 | title | note}}
//                      {{brief add needs | title | note}}
//                      {{brief at b3}}: now I talk about this one, so it lights up in the list on the screen
//
// Asked to show it or to read it out, Blob needs no Claude for that: the list (ui/brief.js) and the words (readOut) are made here.
const { bare } = require('./french');
const { dayish } = require('./day');
const briefish = (t) => /\b(?:morning|daily|my|the|this)\s+(?:(?:whole|entire|full|complete|new|own|little)\s+)*brief(?:ing)?\b|\bbrief(?:ing)?\s+(?:page|today)\b/i.test(String(t || '')) || /\b(?:mon|le|du|ce) (?:petit )?(?:brief|briefing|point du matin|resume du matin)\b/.test(bare(t));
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

// "Read me my daily brief" and "show my brief": nothing to think about, so it does that by itself, at once. With more in the
// sentence ("read my brief and tell me what to skip") it is a question for Claude.
const HEY = '^\\W*(?:(?:hey|ok|okay|yes|so)\\W+)*(?:blob\\W+)?(?:(?:can|could|would|will) you\\s+)?(?:please\\s+)?', END = '(?:\\W+(?:out loud|aloud|loud|to me|for me|again|now|please|for today|today|thanks|thank you|blob))*\\W*$';
const IT = '(?:(?:the|my|this|today[’\']?s)\\s+)*(?:(?:daily|morning|day)\\s+)*(?:brief|briefing|review)';
const READ = new RegExp(`${HEY}read(?:\\s+(?:me|out loud|out|aloud|loud|it|to me))*\\s+${IT}${END}`, 'i'), SHOW = new RegExp(`${HEY}(?:open|show|see|pull up|bring up|give|put up)(?:\\s+(?:me|up))*\\s+${IT}${END}`, 'i');
const FIN = "(?:\\W+(?:a voix haute|a haute voix|maintenant|s'il te plait|stp|du jour|d'aujourd'hui|merci|blob))*\\W*$", CA = '(?:(?:mon|le|ce)\\s+)?(?:brief|briefing|point du matin|resume du matin)', DIS = "^\\W*(?:(?:hey|ok|dis|salut)\\W+)*(?:blob\\W+)?(?:(?:tu peux|peux-tu|est-ce que tu peux)\\s+)?";
const LIS = new RegExp(`${DIS}(?:lis|lire|me lire)(?:-moi|-le-moi)?(?:\\s+a (?:voix haute|haute voix))?\\s+${CA}${FIN}`), MONTRE = new RegExp(`${DIS}(?:montre|montrer|me montrer|ouvre|ouvrir|affiche|afficher)(?:-moi)?\\s+${CA}${FIN}`);
const wantsBrief = (t) => { const s = String(t || ''), f = bare(s); return READ.test(s) || LIS.test(f) ? 'read' : SHOW.test(s) || MONTRE.test(f) ? 'show' : ''; };
// About today, and not about another day: then the list belongs on the screen while you talk.
const ELSE = /\b(?:tomorrow|week|weekend|month|(?:mon|tues|wednes|thurs|fri|satur|sun)days?)\b/i, AUTRE = /\b(?:demain|semaine|week-?end|mois|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\b/;
const todayish = (t) => dayish(t) && !ELSE.test(String(t)) && !AUTRE.test(bare(String(t)));

// What it says when it reads the brief to you: the way somebody would tell it, not every word on the page. What is done, or over
// for more than an hour, is left out. Every bit begins with its mark, so that the list goes along with the voice.
const TELL = {
  en: { of: (d) => `This one is from ${d}.`, start: 'Start with this: ', today: 'Today. ', at: (t) => `At ${t}, `, needs: 'These need you. ', late: (d) => `It was due ${d}`, did: 'Already done for you: ', offers: 'I could also do this for you: ', coming: 'Coming up. ', on: (d) => `${d}: `, none: 'There is nothing left on it. Nice.', end: 'What do you want to start with?' },
  fr: { of: (d) => `Celui-ci date de ${d}.`, start: 'Commence par ça : ', today: 'Aujourd’hui. ', at: (t) => `À ${t}, `, needs: 'Ce qui t’attend. ', late: (d) => `C’était pour ${d}`, did: 'Déjà fait pour toi : ', offers: 'Je peux aussi faire ça pour toi : ', coming: 'À venir. ', on: (d) => `${d} : `, none: 'Il n’y a plus rien dessus. Bien joué.', end: 'Par quoi tu veux commencer ?' },
};
const dayName = (iso, lang = 'en', how = { weekday: 'long', day: 'numeric', month: 'long' }) => { const d = new Date(`${iso}T12:00`); return /^\d{4}-\d\d-\d\d$/.test(iso || '') && !Number.isNaN(+d) ? d.toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-GB', how) : ''; };
const stop = (t) => (t ? t.replace(/[\s,;:]+$/, '') + (/[.!?…]$/.test(t) ? ' ' : '. ') : '');
function readOut(b, lang = 'en', now = new Date()) {
  const T = TELL[lang] || TELL.en, soon = `${String(Math.max(0, now.getHours() - 1)).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const all = b.items.slice(0, 90).map((x, i) => ({ ...x, n: i + 1 })), of = (part, most = 12) => all.filter((x) => x.in === part && !x.done).slice(0, most), out = [];
  const old = b.day !== b.today; if (old && dayName(b.day, lang)) out.push(T.of(dayName(b.day, lang)) + ' ');
  if (b.one) out.push(stop(tidy(b.one, 240)));
  const mark = (x) => `{{brief at b${x.n}}} `, note = (x) => (x.note ? stop(tidy(x.note, 160)) : ''), begun = out.length;
  for (const x of of('start', 1)) out.push(mark(x) + T.start + stop(tidy(x.title, 120)) + note(x));
  of('today').filter((x) => old || !x.time || x.time >= soon).forEach((x, i) => out.push(mark(x) + (i ? '' : T.today) + (x.time ? T.at(x.time) : '') + stop(tidy(x.title, 120)) + note(x)));
  of('needs').forEach((x, i) => out.push(mark(x) + (i ? '' : T.needs) + stop(tidy(x.title, 120)) + note(x) + (x.due && x.due < b.today && dayName(x.due, lang) ? stop(T.late(dayName(x.due, lang))) : '')));
  for (const [part, most] of [['offers', 3], ['did', 4]]) of(part, most).forEach((x, i) => out.push(mark(x) + (i ? '' : T[part]) + stop(tidy(x.title, 120))));
  of('coming', 5).forEach((x, i) => out.push(mark(x) + (i ? '' : T.coming) + (dayName(x.time, lang) ? T.on(dayName(x.time, lang)) : '') + stop(tidy(x.title, 120))));
  out.push(out.length === begun ? T.none : T.end);
  return out.join('').trim();
}
// The same, for the list on the screen.
const HEADS = { start: 'Start here', today: 'Today', needs: 'Needs you', offers: 'I can do this for you', did: 'Done for you', coming: 'Coming up' }, TICKS = ['start', 'today', 'needs'];
function briefPage(b) {
  const short = { weekday: 'short', day: 'numeric' }, all = b.items.slice(0, 90).map((x, i) => ({ n: i + 1, id: x.id, in: x.in, title: tidy(x.title, 120), note: tidy(x.note, 200), done: !!x.done, late: !x.done && !!x.due && x.due < b.today, time: x.in === 'coming' ? dayName(x.time, 'en', short) || x.time || '' : x.time || (x.due && x.due !== b.today ? dayName(x.due, 'en', { day: 'numeric', month: 'short' }) : ''), tick: TICKS.includes(x.in) }));
  return { name: dayName(b.day), old: b.day !== b.today, one: tidy(b.one, 240), parts: Object.keys(HEADS).map((part) => ({ part, name: HEADS[part], rows: all.filter((x) => x.in === part) })).filter((p) => p.rows.length) };
}
module.exports = { briefish, briefStory, changesIn, inShort, wantsBrief, todayish, readOut, briefPage, HEY, END, DIS, FIN };
