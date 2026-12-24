// Claude writes Markdown; this turns it into a page. Two steps: `blocks` reads the text into plain objects (tested in
// tests/markdown.test.js), `markdown` builds them, piece by piece. Nothing Claude writes is ever used as HTML.
const ITEM = /^(\s*)([-*+•]|\d{1,3}[.)])\s+(.*)$/;
const ROW = /^\s*\|.*\|\s*$/;
const RULER = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;
const cells = (line) => line.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));

function blocks(text) {
  const lines = text.replace(/\r/g, '').split('\n'), out = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    const fence = /^\s*(```+|~~~+)\s*([\w+#.-]*)/.exec(line);
    if (fence) {
      const body = []; i++;
      while (i < lines.length && !lines[i].trim().startsWith(fence[1])) body.push(lines[i++]);
      i++;
      out.push({ is: 'code', lang: fence[2], text: body.join('\n') });
      continue;
    }
    const head = /^\s*(#{1,6})\s+(.+?)\s*#*$/.exec(line);
    if (head) { out.push({ is: 'head', deep: head[1].length, text: head[2] }); i++; continue; }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) { out.push({ is: 'rule' }); i++; continue; }
    if (/^\s*>/.test(line)) {
      const body = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) body.push(lines[i++].replace(/^\s*>\s?/, ''));
      out.push({ is: 'quote', inside: blocks(body.join('\n')) });
      continue;
    }
    if (ROW.test(line) && i + 1 < lines.length && RULER.test(lines[i + 1])) {
      const top = cells(line), rows = []; i += 2;
      while (i < lines.length && ROW.test(lines[i])) rows.push(cells(lines[i++]));
      out.push({ is: 'table', top, rows });
      continue;
    }
    const item = ITEM.exec(line);
    if (item) {
      // A list: every line further in than its mark belongs to that row, and may hold a list of its own.
      const deep = item[1].length, numbered = /\d/.test(item[2]), rows = [], from = numbered ? parseInt(item[2], 10) : 1;
      let row = null;
      while (i < lines.length) {
        const l = lines[i], it = ITEM.exec(l), lead = /^\s*/.exec(l)[0].length;
        if (!l.trim()) { // an empty line ends the list, unless it goes on after it
          let j = i + 1; while (j < lines.length && !lines[j].trim()) j++;
          const nx = j < lines.length ? lines[j] : '', nit = ITEM.exec(nx), nlead = /^\s*/.exec(nx)[0].length;
          if (!nx || !(nlead > deep || (nit && nit[1].length === deep && /\d/.test(nit[2]) === numbered))) break;
          row.push(''); i = j; continue;
        }
        if (it && it[1].length <= deep) { if (it[1].length < deep || /\d/.test(it[2]) !== numbered) break; row = [it[3]]; rows.push(row); i++; continue; }
        if (lead <= deep && (/^\s*(#{1,6}\s|```|>)/.test(l))) break;
        row.push(l.slice(Math.min(lead, deep + (lead > deep + 2 ? 2 : lead - deep)))); i++;
      }
      out.push({ is: 'list', numbered, from, rows: rows.map((r) => blocks(r.join('\n'))) });
      continue;
    }
    const body = [];
    while (i < lines.length && lines[i].trim() && !/^\s*(#{1,6}\s|```|~~~|>)/.test(lines[i]) && !(body.length && ITEM.test(lines[i])) && !(ROW.test(lines[i]) && RULER.test(lines[i + 1] || ''))) body.push(lines[i++].trim());
    out.push({ is: 'text', text: body.join('\n') });
  }
  return out;
}

const INLINE = /(`+)(.+?)\1(?!`)|\*\*(?=\S)([\s\S]+?)(?<=\S)\*\*|~~(?=\S)([\s\S]+?)(?<=\S)~~|(?<![\w*])\*(?=[^\s*])([^*\n]+?)(?<=\S)\*(?![\w*])|(?<![\w_])_(?=[^\s_])([^_\n]+?)(?<=\S)_(?![\w_])|\[([^\]\n]+)\]\((https?:\/\/[^\s()]+(?:\([^\s()]*\)[^\s()]*)*)\)|(https?:\/\/[^\s<>()]+[^\s<>().,;:!?'"\]])/g;
function inline(text) {
  const out = []; let at = 0;
  const plain = (s) => { if (s) out.push({ is: 'plain', text: s.replace(/\\([\\`*_{}[\]()#+\-.!|~>])/g, '$1') }); };
  for (const m of text.matchAll(INLINE)) {
    plain(text.slice(at, m.index));
    if (m[1]) out.push({ is: 'code', text: m[2].trim() || m[2] });
    else if (m[3]) out.push({ is: 'b', inside: inline(m[3]) });
    else if (m[4]) out.push({ is: 's', inside: inline(m[4]) });
    else if (m[5] || m[6]) out.push({ is: 'i', inside: inline(m[5] || m[6]) });
    else if (m[7]) out.push({ is: 'a', href: m[8], inside: inline(m[7]) });
    else out.push({ is: 'a', href: m[9], inside: [{ is: 'plain', text: m[9].replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '') }] });
    at = m.index + m[0].length;
  }
  plain(text.slice(at));
  return out;
}

function markdown(text) { // the text, or blocks that are already read
  const el = (tag, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; return e; };
  const words = (box, list) => {
    for (const w of list) {
      if (w.is === 'plain') { w.text.split('\n').forEach((l, i) => { if (i) box.append(el('br')); box.append(l); }); continue; }
      const e = el(w.is);
      if (w.is === 'code') e.textContent = w.text; else words(e, w.inside);
      if (w.is === 'a') { e.href = w.href; e.title = w.href; e.target = '_blank'; }
      box.append(e);
    }
    return box;
  };
  const build = (box, list, tight) => {
    for (const b of list) {
      if (b.is === 'text') box.append(...(tight && list.length === 1 ? words(el('p'), inline(b.text)).childNodes : [words(el('p'), inline(b.text))]));
      else if (b.is === 'head') box.append(words(el('h' + Math.min(4, Math.max(2, b.deep)) ), inline(b.text)));
      else if (b.is === 'rule') box.append(el('hr'));
      else if (b.is === 'quote') { // a text to use somewhere else, such as a reply: one click copies it
        const f = el('div', 'quotebox'), k = el('button', 'copy-code'); k.type = 'button'; k.textContent = 'Copy'; f.append(build(el('blockquote'), b.inside), k); box.append(f);
      }
      else if (b.is === 'code') { const f = el('div', 'codebox'), p = el('pre'), c = el('code'), k = el('button', 'copy-code'); c.textContent = b.text; p.append(c); k.type = 'button'; k.textContent = 'Copy'; f.append(p, k); box.append(f); }
      else if (b.is === 'table') {
        const f = el('div', 'tablebox'), t = el('table'), h = el('tr');
        for (const c of b.top) h.append(words(el('th'), inline(c)));
        t.append(h);
        for (const r of b.rows) { const tr = el('tr'); b.top.forEach((_, i) => tr.append(words(el('td'), inline(r[i] || '')))); t.append(tr); }
        f.append(t); box.append(f);
      } else if (b.is === 'list') {
        const l = el(b.numbered ? 'ol' : 'ul'); if (b.numbered && b.from !== 1) l.start = b.from;
        for (const r of b.rows) l.append(build(el('li'), r, true));
        box.append(l);
      }
    }
    return box;
  };
  return build(el('div', 'md'), Array.isArray(text) ? text : blocks(text));
}
if (typeof module === 'object') module.exports = { blocks, inline };
