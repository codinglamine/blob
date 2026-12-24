const test = require('node:test');
const assert = require('node:assert');
const { blocks, inline } = require('../src/ui/markdown');
const kinds = (t) => blocks(t).map((b) => b.is);

test('the parts of an answer', () => {
  assert.deepEqual(kinds('# A\n\none\ntwo\n\n- x\n- y\n\n> said\n\n---\n\n```py\nprint(1)\n```\n\n| a | b |\n|---|---|\n| 1 | 2 |'), ['head', 'text', 'list', 'quote', 'rule', 'code', 'table']);
  assert.equal(blocks('```\nhalf an answer')[0].text, 'half an answer'); // still being written
});
test('lists inside lists, and numbers that go on', () => {
  const [l] = blocks('1. a\n   - b\n   - c\n\n2. d\n\n   more d');
  assert.equal(l.rows.length, 2); assert.equal(l.rows[0][1].rows.length, 2); assert.equal(l.rows[1].length, 2);
  assert.equal(blocks('3. c\n4. d')[0].from, 3);
});
test('bold, links, and sums that only look like it', () => {
  assert.deepEqual(inline('2*x*3 = a_b_c').map((w) => w.is), ['plain']);
  assert.deepEqual(inline('**a *b* c**')[0].inside.map((w) => w.is), ['plain', 'i', 'plain']);
  assert.equal(inline('[x](https://a.b/c_(d))')[0].href, 'https://a.b/c_(d)');
  assert.equal(inline('[x](javascript:alert(1))')[0].is, 'plain'); // only web links are links
  assert.equal(inline('see https://a.b/c.')[1].href, 'https://a.b/c');
});
test('a long answer is read fast', () => { const t = Date.now(); blocks('- **a** *b* `c` [\n'.repeat(4000)); inline('*a **b _c `d ['.repeat(2000)); assert.ok(Date.now() - t < 600); });
