// Your earlier chats. They are kept on this PC (store.js); this is how he gets to know of them again.
//   "show me my history"            opens the list of them, without asking Claude
//   "what were we doing before?"    the last few go along with the question, short
//   the first words of a new chat   one line goes along: what the last one was about, and when
const { bare } = require('./french');
const OPEN = /^\W*(?:(?:hey|ok|okay)\W+)?(?:blob\W+)?(?:(?:can|could)\s+(?:i|you)\s+)?(?:please\s+)?(?:open|show(?:\s+me)?|see|let me see|bring up)\s+(?:all\s+)?(?:the\s+|my\s+|our\s+)?(?:chat\s+|old\s+|earlier\s+|past\s+|previous\s+|last\s+)*(?:history|chats|conversations)(?:\s+history)?\W*(?:please)?\W*$/i;
const BACK = /\b(?:did|do|were|was|have|had) (?:we|you|i) (?:say|said|do|doing|done|talk|talking|tell|told|mean|make|made|write)\b.{0,40}\b(?:before|earlier|last time|yesterday|just now|previously|a (?:minute|moment|while) ago)\b|\b(?:we|you|i)\s+(?:were|was|are|had been|did|do|said|talked|spoke|made|started)\b.{0,40}\b(?:before|earlier|last time|yesterday|just now|previously|a (?:minute|moment|while) ago)\b|\b(?:earlier|last|previous|old) (?:chat|conversation|time we)\b|\bwhere (?:were we|did we (?:stop|leave off|leave it))\b|\b(?:continue|carry on|pick up|go on) (?:from )?(?:where|what|with what) we\b|\bdo you (?:still )?remember\b|\bmy history\b/i;
const DE = /\b(?:on faisait|on disait|on parlait|on a (?:fait|dit|parle)|tu (?:disais|te souviens|te rappelles))\b|\bla derniere fois\b|\bnos? (?:anciennes? )?(?:conversations?|discussions?)\b|\bou (?:on )?en (?:etait|etions)\b/;
const wantsList = (t) => OPEN.test(String(t || '')) || /^\W*(?:blob\W+)?(?:ouvre|montre(?:[- ]moi)?|affiche)\s+(?:l |mon |mes |nos |les )?(?:historique|anciennes conversations|conversations)\W*$/.test(bare(t).replace(/[’']/g, ' '));
const backish = (t) => BACK.test(String(t || '')) || DE.test(bare(t).replace(/[’']/g, ' '));
const flat = (t, n) => { const s = String(t || '').replace(/\{\{[^}]*\}\}|[<>]/g, ' ').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n).replace(/\s+\S*$/, '') + ' …' : s; };
const ago = (ms) => { const m = Math.round(ms / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} minute${m === 1 ? '' : 's'} ago` : m < 1440 ? `${Math.round(m / 60)} hour${Math.round(m / 60) === 1 ? '' : 's'} ago` : `${Math.round(m / 1440)} day${Math.round(m / 1440) === 1 ? '' : 's'} ago`; };

// chats: as the store keeps them, newest first. here: the chat you are in. full: you asked about them.
function pastStory(chats, here, full, now = Date.now()) {
  const list = chats.filter((c) => c.id !== here && c.msgs.some((m) => m.role === 'user') && c.msgs.some((m) => m.role === 'claude')); if (!list.length) return full ? 'There are none yet.' : '';
  if (!full) { const c = list[0]; return now - c.at > 12 * 3600000 ? '' : `The last chat, ${ago(now - c.at)}, was about: ${flat(c.title || (c.msgs.find((m) => m.role === 'user') || {}).text, 90)}`; }
  return list.slice(0, 4).map((c, i) => `${i ? 'Before that' : 'The last one'}, ${ago(now - c.at)}: "${flat(c.title, 90)}"\n${c.msgs.filter((m) => m.role === 'user' || m.role === 'claude').slice(i ? -4 : -10).map((m) => `  ${m.role === 'user' ? 'They' : 'You'}: ${flat(m.text, i ? 160 : 420)}`).join('\n')}`).join('\n');
}
module.exports = { wantsList, backish, pastStory };
