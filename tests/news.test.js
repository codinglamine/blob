const test = require('node:test');
const assert = require('node:assert');
const { News, LIST, newer, wantsNews } = require('../src/updates');
const { version } = require('../package.json');

const box = (start = {}) => ({ files: { ...start }, read(n) { return this.files[n] || null; }, write(n, d) { this.files[n] = JSON.parse(JSON.stringify(d)); } });
const make = (o = {}) => new News({ store: box(o.files), version, had: true, wants: () => true, fetch: async () => ({ ok: true, json: async () => ({ tag_name: 'v99.1.0', html_url: 'https://evil.example' }) }), ...o });

test('every version is in the list once, newest first, and this one is on top', () => {
  assert.equal(LIST[0].v, version);
  LIST.slice(1).forEach((r, i) => assert.ok(newer(LIST[i].v, r.v), `${LIST[i].v} above ${r.v}`));
  for (const r of LIST) { assert.match(r.day, /^\d{4}-\d\d-\d\d$/); assert.ok(r.title && r.new.length, r.v); for (const t of [r.title, ...r.new]) assert.ok(t.length < 170 && !/[!—<>]/.test(t), t); }
});
test('1.10 comes after 1.9', () => { assert.ok(newer('1.10.0', '1.9.2')); assert.ok(!newer('1.9.2', '1.10.0')); assert.ok(!newer('1.9.2', '1.9.2')); });
test('after an update he says it once, and the new ones have a mark', () => {
  const n = make({ files: { 'news.json': { read: '1.9.2', told: '1.9.2' } } });
  assert.match(n.line(), new RegExp(version.replaceAll('.', '\\.'))); n.told(); assert.equal(n.line(), '');
  assert.ok(n.unread.length); n.read(); assert.equal(n.unread.length, 0);
  assert.deepEqual(n.page().list.filter((r) => r.fresh).map((r) => r.v), LIST.filter((r) => newer(r.v, '1.9.2')).map((r) => r.v));
});
test('new on this PC: nothing is news', () => { const n = make({ had: false }); assert.equal(n.line(), ''); assert.equal(n.unread.length, 0); });
test('he had an older one without this page: he tells it', () => { const n = make(); assert.ok(n.line()); assert.ok(n.unread.some((r) => r.v === '1.8.0')); assert.ok(!n.unread.some((r) => r.v === '1.7.0')); });
test('a newer one on GitHub: told once, and the address is never taken from the answer', async () => {
  let asked = 0, t = 1e12; const n = make({ had: false, now: () => t, fetch: async () => { asked++; return { ok: true, json: async () => ({ tag_name: 'v99.1.0', html_url: 'https://evil.example' }) }; } });
  await n.look(); await n.look(); assert.equal(asked, 1); assert.match(n.line(), /99\.1\.0/); n.told(); assert.equal(n.line(), '');
  assert.equal(n.page().get, 'https://github.com/codinglamine/blob/releases/tag/v99.1.0'); t += 25 * 3600000; await n.look(); assert.equal(asked, 2);
});
test('no internet, a strange answer or the switch off: nothing happens', async () => {
  let t = 1e12, asked = 0; const off = make({ had: false, wants: () => false, fetch: async () => { asked++; } }); await off.look(); assert.equal(asked, 0);
  const none = make({ had: false, now: () => t, fetch: async () => { asked++; throw new Error('offline'); } }); await none.look(); assert.equal(none.line(), ''); await none.look(); assert.equal(asked, 1); t += 3700000; await none.look(); assert.equal(asked, 2);
  const odd = make({ had: false, fetch: async () => ({ ok: true, json: async () => ({ tag_name: '../../x' }) }) }); await odd.look(); assert.equal(odd.out, '');
});
test('asking for it opens the page, other questions do not', () => {
  for (const t of ['What’s new?', 'what\'s new', 'Hey Blob, what is new with you?', 'show me what\'s new', 'what changed since the update?', 'open the changelog', 'Show me the updates', 'Montre-moi les nouveautés']) assert.ok(wantsNews(t), t);
  for (const t of ['what\'s new in physics', 'what changed in Europe after 1945', 'is there a new version of the IB syllabus', 'news', 'what is newton\'s second law', 'quoi de neuf']) assert.ok(!wantsNews(t), t);
});
