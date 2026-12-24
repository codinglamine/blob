// Your easels, the boards in Ridge: mind maps, notes, folders, cards. Over the line between the two (door.js) Blob can read the one
// you have open and change it. Ridge keeps it, draws it, and Ctrl+Z there takes back what Blob did, all of it in one go.
//
// It goes to Claude as text, everything with a number (#4). Claude answers with a block of lines, one change on each:
//   ```easel
//   {"do": "topic", "under": "#4", "text": "Rainfall"}
//   ```
// Nobody sees or hears that block: marks.js takes it out of the answer.
const { bare } = require('./french');
const EASEL = /```[ \t]*easel[^\n]*\n([\s\S]*?)(?:```|$)/gi;
const DOES = new Set(['map', 'topic', 'text', 'note', 'box', 'folder', 'page', 'arrow', 'set', 'color', 'fold', 'close', 'move', 'order', 'remove']);
const easelish = (t) => /\b(?:easel|mind\s?-?map|canvas)s?\b/i.test(String(t || '')) || /\bcartes? mentales?\b|\bchevalet\b/.test(bare(t));

// b: { title, board, picked: [4] }, as Ridge gives it. same: Claude has just seen it, and nothing on it is different.
function easelStory(b, same) {
  const picked = Array.isArray(b.picked) && b.picked.length ? `\nThey have picked: ${b.picked.slice(0, 40).map((n) => '#' + Number(n)).join(', ')}` : '';
  const board = String(b.board || '(empty)'); const cut = board.length > 40000;
  return `"${String(b.title || '').replace(/["<>\n]/g, ' ').slice(0, 120)}"\n${same ? 'The same as in your last look at it.' : board.slice(0, 40000).replace(/\{\{|```/g, ' ')}${cut && !same ? '\n(there is more: it is a very big board)' : ''}${picked}`;
}
// What Claude wants changed. may: is this an address that you gave or that a search found? A page on a board is looked up for its
// name, so an address that somebody hid in a text must not get there.
function easelIn(text, may = () => false) {
  const out = [];
  for (const [, body] of String(text || '').matchAll(EASEL)) for (const row of body.split('\n')) {
    let c = null; try { c = JSON.parse(row.trim().replace(/,$/, '')); } catch {} if (!c || typeof c !== 'object' || !DOES.has(c.do) || out.length > 199) continue;
    if (c.do === 'page' && !(typeof c.url === 'string' && /^https?:\/\//i.test(c.url) && may(c.url))) { if (c.text) out.push({ do: 'text', text: String(c.text), in: c.in, as: c.as }); continue; }
    out.push(c);
  }
  return out;
}
const count = (n, one, more) => (n ? `${n} ${n === 1 ? one : more}` : '');
function easelShort(list) {
  const n = (...k) => list.filter((c) => k.includes(c.do)).length;
  return [count(n('map', 'topic', 'text', 'note', 'box', 'folder', 'page'), 'thing added', 'things added'), count(n('arrow'), 'arrow', 'arrows'), count(n('set', 'color', 'fold', 'close', 'move', 'order'), 'change', 'changes'), count(n('remove'), 'thing taken away', 'things taken away')].filter(Boolean).join(', ');
}
module.exports = { easelish, easelStory, easelIn, easelShort };
