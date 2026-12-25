// What a helper wrote, as a file: a PDF to read or send, or a page for Word. The helper gives Markdown between two marks,
//   {{file pdf | Who else makes this}} ... {{end file}}
// and here it becomes a page with a coloured head, set in Inter (San Francisco is Apple's: it may not travel in a file you send on).
// Nothing the helper wrote is ever used as HTML: every letter goes through esc().
const { pathToFileURL } = require('url'), path = require('path');
const { blocks, inline } = require('./ui/markdown'), { kindOf } = require('./ui/kinds'), { ICON } = require('./ui/icons'), { word } = require('./word');
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const COLOURS = { blue: ['#1f63e0', '#e8f0ff'], red: ['#cb2b24', '#ffeceb'], green: ['#107a3b', '#e6f7ec'], yellow: ['#825900', '#fff5dc'], purple: ['#6a43ee', '#efeaff'], pink: ['#c42263', '#ffeaf2'], orange: ['#b04c08', '#fff0e5'], teal: ['#0a7571', '#e2f7f6'] };

// The page out of an answer, and what is left to say.
function pageIn(text) {
  const t = String(text || ''), m = /\{\{\s*file\s+(pdf|word|docx?)\s*(?:\|\s*([^{}]{1,120}?)\s*)?\}\}([^]*?)(?:\{\{\s*end(?:\s+file)?\s*\}\}|$)/i.exec(t); if (!m || m[3].trim().length < 40) return null;
  const md = m[3].trim(), first = /^#\s+(.+)$/m.exec(md), title = (m[2] || (first && first[1]) || 'Page').replace(/[*_`#]/g, '').replace(/\s+/g, ' ').trim().slice(0, 90);
  return { kind: /pdf/i.test(m[1]) ? 'pdf' : 'word', title, md: first && md.startsWith(first[0]) ? md.slice(first[0].length).trim() : md, rest: (t.slice(0, m.index) + t.slice(m.index + m[0].length)).trim() };
}
const webby = (u) => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch { return ''; } };
const words = (list) => list.map((p) => (p.is === 'plain' ? esc(p.text).replace(/\n/g, '<br>') : p.is === 'code' ? `<code>${esc(p.text)}</code>` : p.is === 'a' ? (webby(p.href) ? `<a href="${esc(webby(p.href))}">${words(p.inside)}</a>` : words(p.inside)) : `<${p.is}>${words(p.inside)}</${p.is}>`)).join('');
const body = (list) => list.map((b) => {
  if (b.is === 'text') return `<p>${words(inline(b.text))}</p>`; if (b.is === 'head') return b.deep <= 2 ? `<h2>${words(inline(b.text))}</h2>` : `<h3>${words(inline(b.text))}</h3>`;
  if (b.is === 'list') return `<${b.numbered ? `ol start="${Number(b.from) || 1}"` : 'ul'}>${b.rows.map((r) => `<li>${r.length === 1 && r[0].is === 'text' ? words(inline(r[0].text)) : body(r)}</li>`).join('')}</${b.numbered ? 'ol' : 'ul'}>`;
  if (b.is === 'table') return `<div class="table"><table><thead><tr>${b.top.map((c) => `<th>${words(inline(c))}</th>`).join('')}</tr></thead><tbody>${b.rows.map((r) => `<tr>${b.top.map((_, i) => `<td>${words(inline(r[i] || ''))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  if (b.is === 'quote') return `<blockquote>${body(b.inside)}</blockquote>`; if (b.is === 'code') return `<pre>${esc(b.text)}</pre>`; return b.is === 'rule' ? '<hr>' : '';
}).join('\n');
function pageHtml({ title, md, about = '', day = new Date() }) {
  const k = kindOf(`${about} ${title}`.replace(/\b(?:pdf|word|docx?|files?|pages?|documents?|fichiers?)\b/gi, ' ')), /* its subject, not that it is a file */ [deep, soft] = COLOURS[k.tint] || COLOURS.blue, font = (f) => pathToFileURL(path.join(__dirname, 'ui/fonts', f)).href;
  return `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; font-src file:"><title>${esc(title)}</title><style>
@font-face { font-family: Inter; font-weight: 100 900; src: url('${font('inter-latin-ext.woff2')}'); } @font-face { font-family: Inter; font-weight: 100 900; src: url('${font('inter-latin.woff2')}'); unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02C6, U+02DA, U+02DC, U+2000-206F, U+20AC, U+2122, U+2212; }
@page { size: A4; margin: 16mm 0 18mm; } @page :first { margin-top: 0; } * { box-sizing: border-box; } html { -webkit-print-color-adjust: exact; } ::-webkit-scrollbar { display: none; } body { margin: 0; color: #1b1b1f; background: #fff; font: 400 10.500pt/1.55 Inter, 'Segoe UI', sans-serif; letter-spacing: -.006em; }
header { display: grid; grid-template-columns: auto 1fr; gap: 0 5mm; align-items: center; padding: 15mm 20mm 12mm; background: ${soft}; } header i { grid-row: 1 / 3; display: grid; place-items: center; width: 17mm; height: 17mm; border-radius: 6mm; corner-shape: superellipse(1.71); background: ${deep}; } header svg { width: 9mm; height: 9mm; fill: #fff; stroke: none; stroke-linecap: round; stroke-linejoin: round; } .l { fill: none; stroke: #fff; stroke-width: 1.900; } .r { stroke: #fff; }
h1 { margin: 0; font-size: 23pt; line-height: 1.14; font-weight: 700; letter-spacing: -.026em; text-wrap: balance; } header p { margin: 1.500mm 0 0; color: #55565e; font-size: 10pt; } main { padding: 9mm 20mm 0; } main > p:first-child { font-size: 12.500pt; line-height: 1.5; letter-spacing: -.012em; }
h2 { margin: 8mm 0 2mm; font-size: 14.500pt; line-height: 1.25; font-weight: 680; letter-spacing: -.018em; break-after: avoid; } h3 { margin: 5mm 0 1mm; font-size: 11.500pt; font-weight: 660; break-after: avoid; } p { margin: 0 0 3mm; orphans: 3; widows: 3; } ul, ol { margin: 0 0 3.500mm; padding-left: 5.500mm; } li { margin: 0 0 1.300mm; } li::marker { color: ${deep}; font-weight: 600; } b { font-weight: 660; } a { color: ${deep}; text-decoration-thickness: .5px; text-underline-offset: 2px; }
.table { margin: 3mm 0 5mm; border-radius: 5mm; corner-shape: superellipse(1.71); overflow: hidden; background: ${soft}; padding: 1mm 0; } table { width: 100%; border-collapse: collapse; font-size: 9.500pt; line-height: 1.42; } th, td { padding: 2.400mm 4mm; text-align: left; vertical-align: top; } th { color: ${deep}; font-weight: 660; } tr { break-inside: avoid; } td { border-top: .3mm solid #fff; } td:first-child { font-weight: 600; }
blockquote { margin: 0 0 4mm; padding: 4mm 5mm; border-radius: 5mm; background: ${soft}; } blockquote p:last-child { margin: 0; } code, pre { font-family: 'Cascadia Code', Consolas, monospace; font-size: 9pt; } pre { padding: 4mm; border-radius: 4mm; background: #f3f4f7; white-space: pre-wrap; } hr { margin: 6mm 0; border: 0; border-top: .3mm solid #e2e3e8; }
</style><header><i><svg viewBox="0 0 24 24">${ICON[k.icon]}</svg></i><h1>${esc(title)}</h1><p>${esc(day.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }))}</p></header><main>${body(blocks(md))}</main>`;
}
// The same for Word: rows as word.js wants them.
function pageRows({ title, md }) {
  const flat = (l, b = false, i = false) => l.flatMap((p) => (p.is === 'plain' || p.is === 'code' ? [[p.text, b, i]] : flat(p.inside, b || p.is === 'b', i || p.is === 'i'))), out = [['title', [[title]]]];
  const go = (list, kind) => { for (const b of list) { if (b.is === 'text') out.push([kind || 'p', flat(inline(b.text))]); else if (b.is === 'head') out.push(['head', flat(inline(b.text))]); else if (b.is === 'list') for (const r of b.rows) go(r, b.numbered ? 'step' : 'item'); else if (b.is === 'quote') go(b.inside); else if (b.is === 'code') out.push(['p', [[b.text]]]); else if (b.is === 'table') out.push(['table', [b.top, ...b.rows].map((r) => b.top.map((_, i) => flat(inline(r[i] || ''))))]); } };
  go(blocks(md)); return out;
}
const fileName = (t) => String(t || '').replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().replace(/[. ]+$/, '').slice(0, 80) || 'Page';
const pagesIn = (pdf) => (pdf.toString('latin1').match(/\/Type\s*\/Page(?![a-z])/gi) || []).length;
module.exports = { pageIn, pageHtml, pageRows, fileName, pagesIn, wordOf: (p) => word(pageRows(p)) };
