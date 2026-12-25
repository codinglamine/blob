const test = require('node:test');
const assert = require('node:assert');
const { Library, wish, videoOf } = require('../src/library');

const file = (title, index, more = {}) => ({ title: 'File:' + title, index, imageinfo: [{ mime: 'image/svg+xml', width: 900, height: 600, thumburl: `https://upload.wikimedia.org/x/1280px-${encodeURIComponent(title)}.png`, descriptionurl: 'https://commons.wikimedia.org/wiki/File:x', extmetadata: { Artist: { value: '<a href="x">Ann &amp; Bo</a>' }, LicenseShortName: { value: 'CC BY 4.0' } }, ...more }] });
const pretend = (answers) => { const asked = []; return [async (url) => { asked.push(url); const a = answers(url); if (!a) return { ok: false, headers: new Map() }; if (a.type) return { ok: true, headers: new Map([['content-type', a.type]]), arrayBuffer: async () => Buffer.from(a.body || 'x') }; return { ok: true, headers: new Map(), json: async () => a }; }, asked]; };

test('what a line for the board asks for', () => {
  assert.deepEqual(wish('picture periodic table | The elements'), { kind: 'picture', what: 'periodic table', label: 'The elements' });
  assert.deepEqual(wish('video https://youtu.be/abcdefghijk | Bonding'), { kind: 'video', what: 'https://youtu.be/abcdefghijk', label: 'Bonding' });
  assert.equal(wish('link see my page | x'), null); assert.equal(wish('picture https://evil.com/a.png | x'), null); assert.equal(wish('plot x^2 | y'), null);
  assert.equal(videoOf('https://www.youtube.com/watch?t=3&v=abcdefghijk'), 'abcdefghijk'); assert.equal(videoOf('https://youtube.com.evil.com/watch?v=abcdefghijk'), '');
});
test('the picture of the article with that name first, then the English ones, and nothing rude', async () => {
  const [get] = pretend((u) => (u.includes('en.wikipedia') ? { query: { pages: [{ title: 'Plant cell', pageimage: 'Lead.svg' }] } } : u.includes('titles=') ? { query: { pages: [file('Lead.svg', 1)] } } : { query: { pages: [file('Plant cell structure fr.svg', 2), file('Plant cell structure-en.svg', 3), file('Nude woman with plant.jpg', 1, { mime: 'image/jpeg' }), file('Strip.svg', 4, { width: 9000 }), file('Paper.pdf', 5, { mime: 'application/pdf' })] } }));
  const list = await new Library(get).pictures('plant cell structure'); assert.deepEqual(list.map((c) => c.name), ['Lead.svg', 'Plant cell structure-en.svg', 'Plant cell structure fr.svg']); assert.equal(list[0].by, 'Ann & Bo'); assert.equal(list[0].rights, 'CC BY 4.0');
});
test('an article about something else doesn’t push in, and it asks only once', async () => {
  const [get, asked] = pretend((u) => (u.includes('en.wikipedia') ? { query: { pages: [{ title: 'Egg cell', pageimage: 'Egg.png' }] } } : { query: { pages: [file('Plant cell.svg', 1)] } })), l = new Library(get);
  assert.deepEqual((await l.pictures('plant cell')).map((c) => c.name), ['Plant cell.svg']); await l.pictures('Plant cell'); assert.equal(asked.length, 2);
});
test('only pictures, and only from there', async () => {
  const [get, asked] = pretend((u) => ({ type: u.includes('bad') ? 'text/html' : 'image/png' })), l = new Library(get);
  assert.match(await l.data('https://upload.wikimedia.org/a.png'), /^data:image\/png;base64,/); await assert.rejects(l.data('https://upload.wikimedia.org/bad')); await assert.rejects(l.data('https://evil.com/a.png')); await assert.rejects(l.data('https://wikimedia.org.evil.com/a.png')); assert.equal(asked.length, 2);
});
test('a video that isn’t there', async () => { const [get] = pretend(() => null); assert.equal(await new Library(get).video('https://youtu.be/abcdefghijk'), null); assert.equal(await new Library(get).video('https://vimeo.com/1'), null); });
test('too busy isn’t the same as nothing: it asks again, and then takes what the article has', async () => {
  let n = 0; const busy = { error: { code: 'cirrussearch-too-busy-error' } }, l = new Library(async (u) => ({ ok: true, headers: new Map(), json: async () => (u.includes('commons') ? (n++, busy) : u.includes('generator=images') ? { query: { pages: [file('Wiggers diagram.svg'), file('Diagram of the heart.svg'), file('Commons-logo.svg')] } } : { query: { pages: [{ title: 'Heart' }] } }) })); l.pause = 1;
  assert.deepEqual((await l.pictures('heart diagram')).map((c) => c.name), ['Diagram of the heart.svg', 'Wiggers diagram.svg']); assert.equal(n, 3);
});
test('every word counts, and words in another language go last', async () => {
  const [get] = pretend((u) => (u.includes('en.wikipedia') ? { query: { pages: [{ title: 'x', missing: true }] } } : { query: { pages: [file('Complete neuron cell diagram en.svg', 1), file('Animal cell diagram Tamil.svg', 2), file('AnimalCell structure.svg', 3)] } }));
  assert.equal((await new Library(get).pictures('animal cell diagram'))[0].name, 'AnimalCell structure.svg');
});
