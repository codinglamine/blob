// "Go to my Notion tab", "next tab", "switch tabs". Ridge has the tabs and finds the one you mean (switcher.js there); this only
// understands that you want one, right here, without Claude, so it is instant. Said in another way it goes to Claude, and it
// answers with a mark: {{tab the essay}}.
// What comes out: { to: 'next' | 'previous' | 'back' }, { nth: 3 }, { find: 'notion' }, or { find, sure: false } when the word
// "tab" wasn't in it: "switch to YouTube" is a tab when you have YouTube open, and otherwise a question like any other.
const { BEFORE, AFTER } = require('./remote');
const GO = '(?:go|switch|move|jump|hop|change|flip|get|take\\s+me|bring\\s+me)(?:\\s+(?:back|over|me))*\\s+(?:to|on|onto)\\s+';
const SHOW = '(?:open|show(?:\\s+me)?|bring\\s+up|pull\\s+up|find|give\\s+me)\\s+(?:up\\s+)?', THE = '(?:(?:the|my|that)\\s+)?', IN = /\s+(?:in|on|inside(?:\s+of)?)\s+(?:ridge|my\s+browser|the\s+browser)$/i;
const is = (s) => new RegExp(`^(?:${s})$`, 'i');
const NTH = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8 }, N = Object.keys(NTH).join('|');
const NEXT = is(`(?:${GO})?${THE}next\\s+tab`), PREVIOUS = is(`(?:${GO})?${THE}previous\\s+tab`);
const BACK = is(`(?:${GO}|go\\s+back\\s+)?${THE}(?:last|other)\\s+tab(?:\\s+(?:i\\s+(?:was|had).*))?|(?:switch|change|flip)\\s+(?:(?:my|the|between)\\s+)*tabs?|go\\s+back\\s+(?:a|one)\\s+tab`);
const NUMBER = is(`(?:${GO}|${SHOW})?${THE}(?:(${N})\\s+tab|tab\\s+(?:number\\s+)?([1-8]|${N}))`);
const NAMED = is(`(?:${GO}|${SHOW})${THE}(\\S.*?)\\s+tab`), ABOUT = is(`(?:${GO}|${SHOW})${THE}tab\\s+(?:(?:with|about|for|on|of|called|named|where)\\s+)(\\S.*)`), LOOSE = is(`${GO}${THE}(\\S+(?:\\s\\S+){0,2})`);
const NOT = /^(?:a|an|another|new|this|that|it|every|all|each|private|blank|empty|button)\b/i;

function tabOf(said) {
  const text = String(said || '').trim(); if (!text || text.length > 160) return null;
  const t = text.replace(BEFORE, '').replace(AFTER, '').replace(IN, '').replace(/[“”"]/g, '').replace(/\s+/g, ' '); if (t.length > 90) return null;
  if (NEXT.test(t)) return { to: 'next' }; if (PREVIOUS.test(t)) return { to: 'previous' }; if (BACK.test(t)) return { to: 'back' };
  const n = NUMBER.exec(t); if (n) { const w = (n[1] || n[2]).toLowerCase(); return { nth: NTH[w] || Number(w) }; }
  const m = ABOUT.exec(t) || NAMED.exec(t); if (m) return NOT.test(m[1]) ? null : { find: m[1] };
  const l = LOOSE.exec(t); return l && !NOT.test(l[1]) && /[a-z]{2}/i.test(l[1]) ? { find: l[1], sure: false } : null;
}
// The mark in an answer of Claude's.
const tabIn = (text) => { const m = /\{\{\s*tab\s+([^}]+?)\s*\}\}/i.exec(String(text || '')); return m ? { find: m[1].slice(0, 80) } : null; };
module.exports = { tabOf, tabIn };
