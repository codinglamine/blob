// A written page on the whiteboard: a title, headings, paragraphs and lists. It comes in line by line, and you can change every word of it.
class Paper {
  constructor(title) {
    this.title = title; const el = this.el = document.createElement('section'); el.className = 'paper come'; el.innerHTML = '<div class="leaf" contenteditable="true" spellcheck="true" role="textbox" aria-multiline="true"><h3></h3></div><div class="tools"><span></span><button type="button" class="copy">Copy</button><button type="button" class="docx">Save for Word</button><button type="button" class="more">Go on in Claude</button></div>';
    this.leaf = el.firstChild; this.leaf.setAttribute('aria-label', title); this.leaf.firstChild.textContent = title; this.count = el.querySelector('span');
    this.leaf.addEventListener('paste', (e) => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain')); }); this.leaf.addEventListener('input', () => { this.title = (this.leaf.querySelector('h3') || {}).textContent || 'Page'; this.words(); });
  }
  add(cmd, text) {
    if (!text) return 0; const tag = { head: 'h4', para: 'p', item: 'li', step: 'li' }[cmd]; let to = this.leaf; if (tag === 'li') { const kind = cmd === 'item' ? 'UL' : 'OL'; to = this.leaf.lastElementChild; if (!to || to.tagName !== kind) this.leaf.append(to = document.createElement(kind)); }
    const e = document.createElement(tag); e.className = 'come'; for (const [i, bit] of text.split(/(\*\*[^*]+\*\*|\*[^*\s][^*]*\*)/).entries()) { if (!bit) continue; if (i % 2) { const b = document.createElement(bit.startsWith('**') ? 'b' : 'i'); b.textContent = bit.replace(/^\*+|\*+$/g, ''); e.append(b); } else e.append(bit); } to.append(e); this.words(); return Math.min(420, 120 + text.length);
  }
  words() { const n = (this.leaf.innerText.match(/[\p{L}\p{N}][\p{L}\p{N}’'-]*/gu) || []).length; this.count.textContent = `${n} word${n === 1 ? '' : 's'}`; }
  told(where, what) { const b = this.el.querySelector(where), was = b.textContent; b.textContent = what; setTimeout(() => { b.textContent = was; }, 1400); }
  // Every line as [what it is, its pieces]: a piece is [text, bold, italic].
  rows() {
    const out = [], pieces = (e, b, i) => [...e.childNodes].flatMap((n) => (n.nodeType === 3 ? [[n.data.replace(/\s+/g, ' '), b, i]] : n.nodeName === 'BR' ? [['\n', b, i]] : pieces(n, b || /^(B|STRONG)$/.test(n.nodeName), i || /^(I|EM)$/.test(n.nodeName))));
    for (const e of this.leaf.childNodes) { if (e.nodeType === 3) { if (e.data.trim()) out.push(['p', [[e.data, false, false]]]); continue; } const kind = { H3: 'title', H4: 'head', UL: 'item', OL: 'step' }[e.nodeName] || 'p'; for (const x of kind === 'item' || kind === 'step' ? e.children : [e]) { const p = pieces(x, false, false); if (p.some(([t]) => t.trim())) out.push([kind, p]); } } return out;
  }
  plain() { let n = 0; return this.rows().map(([k, p]) => { const t = p.map(([x]) => x).join('').trim(); n = k === 'step' ? n + 1 : 0; return k === 'title' ? `# ${t}` : k === 'head' ? `\n## ${t}` : k === 'item' ? `- ${t}` : k === 'step' ? `${n}. ${t}` : t; }).join('\n'); }
  html() { const esc = (t) => t.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])), tag = { title: 'h1', head: 'h2', p: 'p', item: 'li', step: 'li' }; let was = '', out = ''; for (const [k, p] of this.rows()) { const list = { item: 'ul', step: 'ol' }; if (was !== k) out += (list[was] ? `</${list[was]}>` : '') + (list[k] ? `<${list[k]}>` : ''); was = k; out += `<${tag[k]}>${p.map(([t, b, i]) => `${b ? '<b>' : ''}${i ? '<i>' : ''}${esc(t).replace(/\n/g, '<br>')}${i ? '</i>' : ''}${b ? '</b>' : ''}`).join('')}</${tag[k]}>`; } return out + ({ item: '</ul>', step: '</ol>' }[was] || ''); }
}
