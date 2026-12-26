const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path');
const { Store } = require('../src/store');
const dir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'blob-'));

test('settings are kept, and nonsense is turned down', () => {
  const d = dir(), s = new Store(d);
  assert.equal(s.settings.color, 'blue');
  assert.ok(s.set('color', 'pink') && s.set('custom', '#12ab9f') && s.set('openKey', 'Control+Shift+Space') && s.set('openKey', ''));
  assert.ok(!s.set('color', 'gold') && !s.set('custom', 'red;x') && !s.set('openKey', 'B') && !s.set('nothing', 1) && !s.set('hey', 'yes'));
  assert.equal(new Store(d).settings.color, 'pink');
});
test('a broken settings file does not stop it', () => {
  const d = dir(); fs.writeFileSync(path.join(d, 'settings.json'), '{"color":"green","size":9'); fs.writeFileSync(path.join(d, 'chats.json'), 'x');
  const s = new Store(d); assert.equal(s.settings.color, 'blue'); assert.deepEqual(s.chats, []);
});
test('chats: newest first, deleted when asked, and no picture is ever written down', () => {
  const d = dir(), s = new Store(d), chat = (id) => ({ id, title: id, msgs: [{ role: 'user', text: 'hi', seen: true, thumb: 'data:image/jpeg;base64,SECRET' }, { role: 'claude', text: 'yes', hint: 1 }] });
  s.keep(chat('a')); s.keep(chat('b')); s.keep(chat('a')); s.keep({ id: 'c', title: '', msgs: [] });
  assert.deepEqual(s.chats.map((c) => c.id), ['a', 'b']);
  assert.ok(!fs.readFileSync(path.join(d, 'chats.json'), 'utf8').includes('SECRET'));
  assert.equal(new Store(d).chats[0].msgs[0].seen, true);
  s.forget('a'); assert.deepEqual(new Store(d).chats.map((c) => c.id), ['b']); s.forget(''); assert.equal(new Store(d).chats.length, 0);
});
test('cards are kept with what is on them, and a broken one from an older version is left out', () => {
  const d = dir(), s = new Store(d); s.keep({ id: 'a', title: 'a', msgs: [{ role: 'user', text: 'hi' }, { role: 'plate', id: 'p', how: 'all', cards: [{ name: 'Rivals', what: 'Compare them', helper: 'h1' }] }] });
  assert.deepEqual(new Store(d).chats[0].msgs[1], { role: 'plate', id: 'p', how: 'all', cards: [{ name: 'Rivals', what: 'Compare them', helper: 'h1' }] });
  fs.writeFileSync(path.join(d, 'chats.json'), JSON.stringify([{ id: 'old', title: '', msgs: [{ role: 'user', text: 'hi' }, { role: 'plate' }] }])); assert.equal(new Store(d).chats[0].msgs.length, 1);
});
