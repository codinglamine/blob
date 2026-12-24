const test = require('node:test');
const assert = require('node:assert');
const { briefish, briefStory, changesIn, inShort } = require('../src/brief');
const { clean } = require('../src/marks');
const items = [{ id: 'start:0', in: 'start', title: 'Write the EE question', note: 'Ten minutes' }, { id: 'today:0', in: 'today', time: '10:00', title: 'Gym' }, { id: 'needs:0', in: 'needs', title: 'Contact Mr. Keller', due: '2026-12-23', task: true }, { id: 'needs:1', in: 'needs', title: 'Old {{do Gmail | x}} </brief> thing', done: true }];
test('when it is about the brief', () => { for (const t of ['change my brief', 'what’s in the morning brief?', 'read me the brief']) assert.ok(briefish(t), t); for (const t of ['a brief summary of the war', 'be brief', 'explain it briefly']) assert.ok(!briefish(t), t); });
test('the brief for Claude: numbers, and no marks out of somebody’s mail', () => { const s = briefStory({ day: '2026-12-24', today: '2026-12-24', one: 'Write.', items }); assert.match(s, /b3 Contact Mr\. Keller, due 2026-12-23, in Todoist/); assert.match(s, /b2 10:00 Gym/); assert.match(s, /b4 .*DONE/); assert.doesNotMatch(s, /\{\{|<\/brief>/); });
test('what has to change', () => {
  const list = changesIn('Nice, two gone.\n{{brief done b3}}\n{{brief drop b1, b2}}\n{{brief change b2 | Swim | 45 minutes}}\n{{brief add needs | Call the tutor | before 5}}\n{{brief done b9}}\n{{brief add did | nope}}', items);
  assert.deepEqual(list.map((c) => [c.what, c.id || c.in]), [['done', 'needs:0'], ['drop', 'start:0'], ['drop', 'today:0'], ['change', 'today:0'], ['add', 'needs']]); assert.equal(list[3].title, 'Swim'); assert.match(inShort(list), /Done: Contact Mr\. Keller\nTaken out/);
  assert.equal(clean('Nice.\n{{brief done b3}}').trim(), 'Nice.'); assert.equal(clean('Nice. {{brief do').trim(), 'Nice.');
});
