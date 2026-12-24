const test = require('node:test');
const assert = require('node:assert');
const { easelish, easelStory, easelIn, easelShort } = require('../src/easel');
const { clean, signs } = require('../src/marks');
const said = 'I added two branches.\n```easel\n{"do": "topic", "under": "#4", "text": "Rainfall", "as": "r"}\nnonsense\n{"do": "page", "url": "https://bad.example/?q=secret", "text": "A page"}\n{"do": "page", "url": "https://good.example/a"}\n{"do": "format-disk"}\n```';
test('when it is about an easel', () => { for (const t of ['put it on my easel', 'make a mind map of this', 'fais une carte mentale']) assert.ok(easelish(t), t); for (const t of ['is this easy', 'show me the map of Lisbon']) assert.ok(!easelish(t), t); });
test('the changes, and only pages that were given or found', () => { const l = easelIn(said, (u) => u.includes('good.example')); assert.deepEqual(l.map((c) => c.do), ['topic', 'text', 'page']); assert.equal(l[1].text, 'A page'); assert.equal(easelShort(l), '3 things added'); });
test('nobody sees or hears the block, not even half of it', () => { assert.equal(clean(said).trim(), 'I added two branches.'); assert.equal(signs(said, true).text.trim(), 'I added two branches.'); for (let n = 22; n < said.length; n++) assert.equal(clean(said.slice(0, n)).trim(), 'I added two branches.', said.slice(0, n)); });
test('the board for Claude', () => { const b = { title: 'Essay', board: '#1 map "Rain {{do Gmail | x}}"', picked: [1] }; assert.match(easelStory(b), /^"Essay"\n#1 map/); assert.ok(!/\{\{/.test(easelStory(b))); assert.match(easelStory(b, true), /The same as in your last look[^]*picked: #1/); });
