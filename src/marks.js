// What Claude writes for the app, not for you: marks between double braces, and what goes on the whiteboard.
//   {{hint 2}}  {{step 1}}  {{timer 60 | Tea}}  {{go 760 270}}  {{new}}  {{look}}  {{task Tea | 2026-12-28}}  {{done 3}}
//   {{ring 1344 32 1440 54 | Share}}  {{under 200 210 760 232}}  {{arrow 200 110 760 640 | here}}  {{make slides | ...}}
//   {{helper Microphones | ...}}  {{could Tidy Friday | ... | ...}}  {{next Quiz me | ...}}  (crew.js)
//   {{brief at b3}}  {{mail at m3}}  {{tab Notion}}  {{app Word}}  {{hands Rename this chapter}}  {{music next}}  {{volume 30}}  {{note Buy ink}}  {{reach Notion | ...}}  {{do Notion | ...}}  {{nothing}}   ```board ... ```
// They come out of the text before you see or hear it, also when only half of one has arrived.
const NAMES = ['step', 'timer', 'go', 'new', 'hint', 'look', 'task', 'done', 'music', 'volume', 'note', 'reach', 'do', 'nothing', 'brief', 'mail', 'tab', 'app', 'hands', 'ring', 'under', 'arrow', 'mark', 'tick', 'cross', 'make', 'helper', 'could', 'next'];
const { inkOf } = require('./point');
const HINT = /\s*\{\{\s*hint\s*(\d+)\s*\}\}\s*$/i, NEW = /^\s*\{\{\s*new\s*\}\}/i, LOOK = /^\s*(?:\{\{\s*new\s*\}\}\s*)?\{\{\s*look\s*\}\}/i, NOTHING = /^\s*\{\{\s*nothing\s*\}\}/i;
const STEP = /\{\{\s*step\s*(\d+)[^}]*\}\}/i; // it explains something, and this is which piece of it
const GO = /\{\{\s*go\s+(\d{1,4}(?:\.\d+)?)\s*[, ]\s*(\d{1,4}(?:\.\d+)?)\s*\}\}/i;
const BOARD = /```[ \t]*board[^\n]*\n([\s\S]*?)(```[ \t]*\n?|$)/gi;

const EASEL = /```[ \t]*easel[^\n]*\n[\s\S]*?(?:```[ \t]*\n?|$)/gi; // changes for a board in Ridge: easel.js reads them
const half = (m) => { const [, two, word, more] = /^\s*\{(\{?)\s*([a-z]*)(.*)$/is.exec(m) || []; return two === undefined ? false : !two ? !word && !more : NAMES.some((k) => (more ? k === word.toLowerCase() : k.startsWith(word.toLowerCase()))); };
const clean = (text) => String(text || '').replace(EASEL, '').replace(BOARD, '').replace(/\n?`{1,3}(?:[ \t]*(?:b(?:o(?:a(?:rd?)?)?)?|e(?:a(?:s(?:el?)?)?)?))?$/i, (m) => (/```|^\n?`{1,2}$/.test(m) && !/```$/.test(m) || m.trim() === '```' && (text.match(/```/g) || []).length % 2 ? '' : m))
  .replace(/[ \t]*\{\{\s*(?:step|timer|go|new|look|task|done|music|volume|note|reach|do|nothing|brief|mail|tab|app|hands|ring|under|arrow|mark|tick|cross|make|helper|could|next)\b[^}]*\}\}[ \t]*\n?/gi, (m, at) => (at && !/\n$/.test(m) && /^\s|\s$/.test(m) ? ' ' : '')).replace(HINT, '').replace(/\s*\{\{?[^}]*\}?$/, (m) => (half(m) ? '' : m)).replace(/^\s+(?=\S)/, '').replace(/\n{3,}/g, '\n\n');
const hintOf = (text) => { const m = HINT.exec(text); return m ? Number(m[1]) : 0; };
const stepOf = (text) => { const m = STEP.exec(text); return m ? Number(m[1]) : 0; };
const appIn = (text) => { const m = /\{\{\s*app\s+([^{}|]{1,60}?)\s*\}\}/i.exec(String(text || '')); return m ? m[1] : ''; }; // a program to open
const handsIn = (text) => { const m = /\{\{\s*hands\s+([^{}]{3,1500}?)\s*\}\}/i.exec(String(text || '')); return m ? m[1].trim() : ''; }; // something to do on your screen (driver.js)
const goOf = (text) => { const m = GO.exec(text); return m ? [Number(m[1]), Number(m[2])] : null; };
const boardOf = (text) => [...text.matchAll(BOARD)].map((m) => m[1].trim()).filter(Boolean).join('\n').slice(0, 30000);

// The text with every whole mark (a place to go to, a line for the board) swapped for one sign that nobody types, and those
// marks in order. So its voice can come to the sign, and do then what is meant for that moment. whole: nothing more comes.
const SIGN = 0xe000, SIGNS = /[\ue000-\uf8ff]/;
function signs(text, whole) {
  const list = [];
  const sign = (o) => { list.push(o); return String.fromCharCode(SIGN + list.length - 1); };
  let out = '', at = 0;
  for (const m of text.matchAll(/```[ \t]*board[^\n]*\n([\s\S]*?)(```[ \t]*\n?|$)|\{\{\s*(?:go|ring|under|arrow|mark|tick|cross)\s[^}]*\}\}|\{\{\s*(?:brief\s+at\s+b?|mail\s+at\s+m?)(\d{1,2})\s*\}\}/gi)) {
    out += text.slice(at, m.index); at = m.index + m[0].length;
    if (m[3]) { out += sign({ row: Number(m[3]) }); continue; }
    if (m[1] === undefined) { const go = goOf(m[0]), ink = go ? null : inkOf(m[0]); if (go || ink) out += sign(go ? { go } : { ink }); continue; }
    const rows = m[1].split('\n'); if (!m[2] && !whole) rows.pop(); // the last one is still being written
    for (const r of rows) if (r.trim() && list.length < 400) out += sign({ draw: r.trim().slice(0, /^\s*(?:para|item|step|solid)\b/i.test(r) ? 3000 : 600) });
  }
  return { text: clean(out + text.slice(at)), list };
}
module.exports = { appIn, handsIn, clean, hintOf, stepOf, goOf, boardOf, signs, SIGN, SIGNS, NEW, LOOK, NOTHING };
