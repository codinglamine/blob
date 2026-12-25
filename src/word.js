// A page from the whiteboard as a file for Word. Such a file is a zip with a few small texts in it; this writes one, nothing more.
const zlib = require('zlib');
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
function zip(files) {
  const all = [], ends = []; let at = 0;
  for (const [name, text] of files) {
    const n = Buffer.from(name), data = Buffer.from(text), small = zlib.deflateRawSync(data), crc = zlib.crc32(data), h = Buffer.alloc(30), e = Buffer.alloc(46);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x0800, 6); h.writeUInt16LE(8, 8); h.writeUInt16LE(0x5c21, 12); h.writeUInt32LE(crc, 14); h.writeUInt32LE(small.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(n.length, 26);
    e.writeUInt32LE(0x02014b50, 0); e.writeUInt16LE(20, 4); h.copy(e, 6, 4, 30); e.writeUInt32LE(at, 42); all.push(h, n, small); ends.push(e, n); at += 30 + n.length + small.length;
  }
  const list = Buffer.concat(ends), last = Buffer.alloc(22); last.writeUInt32LE(0x06054b50, 0); last.writeUInt16LE(files.length, 8); last.writeUInt16LE(files.length, 10); last.writeUInt32LE(list.length, 12); last.writeUInt32LE(at, 16); return Buffer.concat([...all, list, last]);
}
const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"', HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', KIND = { title: 'Title', head: 'Heading1', item: 'ListBullet', step: 'ListNumber' };
// rows: [what it is, [[text, bold, italic], ...]]
function word(rows) {
  const run = ([t, b, i]) => `<w:r>${b || i ? `<w:rPr>${b ? '<w:b/>' : ''}${i ? '<w:i/>' : ''}</w:rPr>` : ''}${String(t).split('\n').map((x) => `<w:t xml:space="preserve">${esc(x)}</w:t>`).join('<w:br/>')}</w:r>`;
  const line = '<w:tcBorders><w:bottom w:val="single" w:sz="4" w:color="D8DAE0"/></w:tcBorders>', table = (all) => `<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/></w:tblPr>${all.map((r, i) => `<w:tr>${r.map((c) => `<w:tc><w:tcPr>${line}</w:tcPr><w:p>${c.map(([t, b, x]) => run([t, b || !i, x])).join('')}</w:p></w:tc>`).join('')}</w:tr>`).join('')}</w:tbl><w:p/>`;
  const body = rows.map(([k, p]) => (k === 'table' ? table(p) : `<w:p>${KIND[k] ? `<w:pPr><w:pStyle w:val="${KIND[k]}"/>${k === 'item' || k === 'step' ? `<w:numPr><w:ilvl w:val="0"/><w:numId w:val="${k === 'item' ? 1 : 2}"/></w:numPr>` : ''}</w:pPr>` : ''}${p.map(run).join('')}</w:p>`)).join('');
  const style = (id, name, size, more, para) => `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/><w:basedOn w:val="Normal"/><w:qFormat/><w:pPr>${para}</w:pPr><w:rPr>${more}<w:sz w:val="${size}"/></w:rPr></w:style>`, level = (id, fmt, text) => `<w:abstractNum w:abstractNumId="${id}"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="${fmt}"/><w:lvlText w:val="${text}"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="720" w:hanging="360"/></w:pPr></w:lvl></w:abstractNum>`;
  return zip([
    ['[Content_Types].xml', `${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/></Types>`],
    ['_rels/.rels', `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`],
    ['word/_rels/document.xml.rels', `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/></Relationships>`],
    ['word/document.xml', `${HEAD}<w:document ${W}><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1304" w:right="1304" w:bottom="1304" w:left="1304" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`],
    ['word/styles.xml', `${HEAD}<w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/><w:sz w:val="22"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="140" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>${style('Title', 'Title', 44, '<w:b/>', '<w:spacing w:after="240"/>')}${style('Heading1', 'heading 1', 28, '<w:b/>', '<w:keepNext/><w:spacing w:before="280" w:after="100"/><w:outlineLvl w:val="0"/>')}${style('ListBullet', 'List Bullet', 22, '', '<w:spacing w:after="60"/>')}${style('ListNumber', 'List Number', 22, '', '<w:spacing w:after="60"/>')}</w:styles>`],
    ['word/numbering.xml', `${HEAD}<w:numbering ${W}>${level(0, 'bullet', '•')}${level(1, 'decimal', '%1.')}<w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num><w:num w:numId="2"><w:abstractNumId w:val="1"/></w:num></w:numbering>`],
  ]);
}
module.exports = { word, zip };
