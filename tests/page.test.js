const test = require('node:test'), assert = require('node:assert');
const { pageIn, pageHtml, fileName, wordOf } = require('../src/page'), { helpersIn, couldIn } = require('../src/crew'), { kindOf, faceOf } = require('../src/ui/kinds');
test('the page is taken out of an answer', () => {
  const p = pageIn('Eight of them.\n\n{{file pdf | Who else}}\n# Who else\nA first line that is long enough to count as a page.\n\n## More\ntext\n{{end file}}\n'); assert.equal(p.kind, 'pdf'); assert.equal(p.title, 'Who else'); assert.equal(p.rest, 'Eight of them.'); assert.match(p.md, /^A first line/);
  assert.equal(pageIn('no file here'), null); assert.equal(pageIn('{{file pdf | x}} short {{end file}}'), null); assert.ok(pageIn(`{{file word | Notes}}\n${'words '.repeat(20)}`), 'the end mark was forgotten');
});
test('nothing a helper writes becomes HTML', () => {
  const h = pageHtml({ title: '<script>x</script>', md: 'Hi <img src=x onerror=1> [a](javascript:alert(1)) [b](https://example.com/?a="1") **bold**\n\n| A | B |\n|---|---|\n| <b>1</b> | 2 |' });
  assert.ok(!/<script|<img|href="javascript:/i.test(h)); assert.match(h, /&lt;img/); assert.match(h, /<b>bold<\/b>/); assert.match(h, /<td>&lt;b&gt;1/); assert.match(h, /href="https:\/\/example\.com\/\?a=%221%22"/);
});
test('what a file may be called', () => { assert.equal(fileName('Who / else: "makes" this?'), 'Who else makes this'); assert.equal(fileName('...'), 'Page'); });
test('a page for Word, with a table in it', () => { const z = wordOf({ title: 'T', md: 'One\n\n| A | B |\n|---|---|\n| 1 | 2 |' }); assert.equal(z.readUInt32LE(0), 0x04034b50); });
test('the mark: tabs, accounts and a file', () => {
  const [a, b, c] = helpersIn('{{helper Who | in: tabs | makes: pdf | find them all now}} {{helper Mail | in: Gmail, tabs | the whole job}} {{helper Notes | makes: word | in: Google Drive | sum them up}}');
  assert.deepEqual([a.tabs, a.makes, a.from, a.task], [true, 'pdf', [], 'find them all now']); assert.deepEqual([b.tabs, b.from, b.makes], [true, ['Gmail'], undefined]); assert.deepEqual([c.makes, c.from], ['word', ['Google Drive']]);
  assert.equal(couldIn('{{could Notes | A PDF of chapter 6 | makes: pdf | make it so}}')[0].makes, 'pdf');
});
test('every card gets the icon that goes with it', () => {
  for (const [t, k] of [['Reply to Nora', 'mail'], ['Friday, sorted out', 'calendar'], ['Réponse à Nora', 'mail'], ['Trip to Lyon', 'trip'], ['Rappels de demain', 'todo'], ['Competitors as a PDF', 'file'], ['Notes for biology', 'learn'], ['Museums near me', 'map'], ['Microphones', 'shop'], ['Who else does this', 'search']]) assert.equal(kindOf(t).icon, k, t);
  assert.equal(faceOf('nora lindqvist').letter, 'N'); assert.equal(faceOf('').letter, '?'); assert.equal(faceOf('Theo').tint, faceOf('theo').tint);
});
