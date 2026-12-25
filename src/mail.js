// Your mail as a list on the screen: what Gmail gave for a search, in rows you can press. No Claude has to write it all again.
const { both, bare } = require('./french');
const { HEY, END, DIS, FIN } = require('./brief');
const line = (t, n) => String(t || '').replace(/&#39;/g, '’').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/[\u200b-\u200f\u2060\ufeff\u034f\u00ad]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
// What a search gives: threads, each with its mails. Null when it is something else.
function mailRows(text) {
  let o = null; try { o = JSON.parse(text); } catch {} if (!o || !Array.isArray(o.threads) || !o.threads.length) return null;
  return o.threads.slice(0, 25).map((t, i) => { const all = t.messages || [], m = all[all.length - 1] || {}, l = all.flatMap((x) => x.labelIds || []), who = (m.addressDisplayNames || []).find((a) => a.emailAddress === m.sender), d = new Date(Number(m.internalDate) || m.date);
    return { n: i + 1, id: String(m.id || t.id || ''), thread: String(t.id || ''), name: line(who && who.displayName, 80), from: line(m.sender, 120), at: isNaN(d) ? 0 : +d, subject: line(m.subject, 160) || 'no subject', first: line(m.snippet, 200), unread: l.includes('UNREAD'), advert: l.some((x) => /PROMOTIONS|SOCIAL/.test(x)) }; });
}
// For Claude: one line for each, enough to say what is there.
const mailStory = (rows) => rows.map((r) => `m${r.n} ${r.name ? `${r.name} <${r.from}>` : r.from || 'unknown'} | ${r.at ? new Date(r.at).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''} | ${r.subject} | ${r.first}${r.unread ? ' | unread' : ''}${r.advert ? ' | advert' : ''} | id ${r.id}`).join('\n');
// For the page: what you haven't read first, adverts at the bottom.
function mailPage(rows, now = new Date()) {
  const when = (at) => { if (!at) return ''; const d = new Date(at), days = Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / 864e5); return days <= 0 ? d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : days < 7 ? d.toLocaleDateString('en-GB', { weekday: 'short' }) : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); };
  const row = (r) => ({ n: r.n, id: r.id, in: r.advert ? 'advert' : 'mail', title: r.name || r.from || 'Unknown', about: r.subject, note: r.first, time: when(r.at), unread: r.unread, open: true }), of = (f) => rows.filter(f).map(row);
  const new_ = rows.filter((r) => r.unread && !r.advert).length; return { name: new_ && rows.length > new_ ? `${rows.length} in the list` : '', one: new_ === 1 ? '1 new mail' : new_ ? `${new_} new mails` : 'Nothing new', parts: [{ name: 'New', rows: of((r) => r.unread && !r.advert) }, { name: 'Read', rows: of((r) => !r.unread && !r.advert) }, { name: 'Adverts and updates', rows: of((r) => r.advert) }].filter((p) => p.rows.length) };
}
// "Open my Gmail": the list, and one sentence about it. That needs no Claude to think.
const IT = '(?:(?:the|my|all|any|new|latest|last|recent|unread|today[’\']?s)\\s+)*(?:gmail|g-?mail|inbox|mailbox|e-?mails?|mails?)(?:\\s+(?:inbox|list|app))?', CA = '(?:(?:mon|ma|mes|la|les|tous|nouveaux|derniers)\\s+)*(?:gmail|e-?mails?|mails?|boite mail|boite de reception|courriels?)';
const SHOW = new RegExp(`${HEY}(?:open|show|see|list|pull up|bring up|give)(?:\\s+(?:me|up))*\\s+${IT}${END}`, 'i'), MONTRE = new RegExp(`${DIS}(?:montre|montrer|me montrer|ouvre|ouvrir|affiche|afficher)(?:-moi)?\\s+${CA}${FIN}`);
const wantsMail = (t) => SHOW.test(String(t || '')) || MONTRE.test(bare(String(t || '')));
function mailWords(rows, lang) {
  const mine = rows.filter((r) => !r.advert), fresh = mine.filter((r) => r.unread), n = fresh.length, who = (r) => r.name || r.from.split('@')[0];
  if (lang === 'fr') return !n ? 'Rien de nouveau. Voilà les derniers.' : n === 1 ? `Un nouveau mail, de ${who(fresh[0])}.` : `${n} nouveaux mails. Le dernier vient de ${who(fresh[0])}.`;
  return !n ? 'Nothing new. These are the last ones.' : n === 1 ? `One new mail, from ${who(fresh[0])}.` : `${n} new mails. The latest is from ${who(fresh[0])}.`;
}
// Is this about one of your accounts? Then the way there can begin before your question is finished: see ready and ahead in reach.js.
const MAIL = both(/\b(?:e-?mails?|mails?|inbox|gmail)\b/i, /\b(?:e-?mails?|mails?|courriels?|boite mail|boite de reception|gmail)\b/i);
const LOOKS = both(/\b(?:check|read|look|any|anything|new|what|what[’']?s|show|see|did|got|get|latest|last|who|have i)\b/i, /\b(?:regarde|verifie|lis|montre|nouveaux?|dernier|derniers|quels?|qui|est-ce que|j'ai)\b/i);
const DOES = both(/\b(?:send|write|reply|answer|respond|draft|forward|delete|trash|archive|unsubscribe|address)\b/i, /\b(?:envoie|envoyer|ecris|ecrire|reponds|repondre|brouillon|transfere|supprime|supprimer|adresse)\b/i);
const mailish = (t) => MAIL.test(t) && LOOKS.test(t) && !DOES.test(t); // only to look: nothing is written or sent
const accountIn = (t) => (MAIL.test(t) ? 'Gmail' : (/\b(?:notion|google drive|canva|figma)\b/i.exec(t) || [''])[0]);
module.exports = { mailish, accountIn, mailRows, mailStory, mailPage, mailWords, wantsMail };
