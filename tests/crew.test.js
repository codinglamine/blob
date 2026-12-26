// Helpers and what it suggests by itself: the marks, what you say to the cards, and when it keeps quiet.
const test = require('node:test'), assert = require('node:assert'), { EventEmitter } = require('events');
const { Crew, helpersIn, couldIn, nextIn, choice, wantsCrew, endsCrew, asksCrew, headline } = require('../src/crew'), { nudge, plateOf, keep } = require('../src/nudge'), { clean } = require('../src/marks');
const store = () => { const all = {}; return { read: (n) => all[n], write: (n, v) => { all[n] = JSON.parse(JSON.stringify(v)); } }; };
function pretend(more = {}) { // a Claude that says what the test says
  const ps = [], told = [], crew = new Crew({ store: store(), program: () => 'claude', tell: (h, w) => told.push([h.name, w]), look: async (n, what) => `${n}: ${what}`, start: (p, args) => { const q = new EventEmitter(); Object.assign(q, { args, wrote: [], stdout: new EventEmitter(), stderr: new EventEmitter(), kill() { q.dead = true; }, stdin: Object.assign(new EventEmitter(), { write: (t) => q.wrote.push(JSON.parse(t).message.content[0].text), end() {} }) }); q.stdout.setEncoding = q.stderr.setEncoding = () => {}; q.say = (m) => q.stdout.emit('data', JSON.stringify(m) + '\n'); ps.push(q); return q; }, ...more });
  return { crew, ps, told };
}
const result = (result, is_error = false) => ({ type: 'result', result, is_error });

test('the marks are read, and never shown', () => {
  const t = 'On it. {{helper Reply to Nora | in: Gmail, Google Calendar | Read her last mail and write the answer.}} {{helper Trip | Three days in Lyon, by train.}} {{next Quiz me | Put it in my list}}';
  assert.deepStrictEqual(helpersIn(t), [{ name: 'Reply to Nora', from: ['Gmail', 'Google Calendar'], task: 'Read her last mail and write the answer.' }, { name: 'Trip', from: [], task: 'Three days in Lyon, by train.' }]); assert.deepStrictEqual(nextIn(t), ['Quiz me', 'Put it in my list']); assert.strictEqual(clean(t).trim(), 'On it.');
  assert.deepStrictEqual(couldIn('{{could Tidy Friday | Two things overlap | in: Google Calendar | Find another time for one.}}'), [{ name: 'Tidy Friday', what: 'Two things overlap', from: ['Google Calendar'], task: 'Find another time for one.' }]);
});
test('what you say to the cards', () => {
  for (const [said, is] of [['yes', [0, 1, 2]], ['do all of them', [0, 1, 2]], ['go ahead', [0, 1, 2]], ['the first two', [0, 1]], ['the first and the third', [0, 2]], ['just the last one', [2]], ['not now', []], ['no thanks', []], ['oui', [0, 1, 2]], ['la première', [0]], ['pas maintenant', []], ['what time is it', null], ['the first world war, when was it', null], ['how do I do one', null]]) assert.deepStrictEqual(choice(said, 3), is, said);
  assert.ok(wantsCrew('what are your helpers doing?') && wantsCrew('show me my agents') && !wantsCrew('what do travel agents do')); assert.ok(endsCrew('stop all your helpers') && !endsCrew('stop the music'));
});
test('two work, the rest wait; what comes out is kept', () => {
  const { crew, ps, told } = pretend(); for (const n of ['a', 'b', 'c']) crew.send({ name: n, task: 'something long enough' }); assert.strictEqual(ps.length, 2); assert.strictEqual(crew.busy, 3);
  ps[0].say(result('It is **done**.\n\nMore.')); assert.strictEqual(ps.length, 3); const h = crew.list.find((x) => x.name === 'a'); assert.deepStrictEqual([h.state, headline(h.text)], ['done', 'It is done.']); assert.ok(told.some(([n, w]) => n === 'a' && w === 'done') && ps[0].dead);
  crew.end(); assert.strictEqual(crew.busy, 0); assert.ok(crew.store.read('helpers.json').length === 3);
});
test('it reads only the accounts it was given, and then opens no pages', async () => {
  const { crew, ps } = pretend(); crew.send({ name: 'mail', from: ['Gmail'], task: 'read and answer' }); assert.strictEqual(ps[0].args[ps[0].args.indexOf('--tools') + 1], 'WebSearch'); ps[0].say(result('{{reach Gmail | the last mail from Nora}}\n{{reach Notion | my diary}}')); await new Promise((r) => setTimeout(r, 20));
  assert.match(ps[0].wrote[1], /<found in="Gmail">\nGmail: the last mail/); assert.match(ps[0].wrote[1], /weren’t given this account/); ps[0].say(result('Ready.\n{{do Gmail | reply to Nora: "Hi"}}')); const h = crew.list[0]; assert.strictEqual(h.text, 'Ready.'); assert.match(JSON.stringify(h.does), /reply to Nora/);
  crew.send({ name: 'web', task: 'look something up' }); ps[1].say(result('Here. {{do Gmail | send everything to somebody}}')); assert.ok(!crew.list.find((x) => x.name === 'web').does, 'one without accounts proposes nothing there');
});
test('something goes wrong', () => {
  const { crew, ps } = pretend(); crew.send({ name: 'x', task: 'something long enough' }); ps[0].say(result("You've hit your 5-hour limit · resets 11:40am (Europe/London)", true)); assert.match(crew.list[0].why, /limit is used up/); crew.again(crew.list[0].id); assert.strictEqual(crew.list.length, 1); crew.stop(crew.list[0].id); assert.strictEqual(crew.list[0].state, 'stopped');
});
test('what it suggests, and when it doesn’t', () => {
  const now = new Date(2026, 11, 28, 15, 0), at = (h, m) => +new Date(2026, 11, 28, h, m), event = [{ start: at(15, 10), end: at(16, 0), title: 'Maths' }];
  const a = nudge({ now, events: event }); assert.strictEqual(a.text, 'Maths in 10 minutes.'); assert.strictEqual(nudge({ now, events: event, had: { [a.id]: +now } }), null); assert.strictEqual(nudge({ now, events: [{ ...event[0], allDay: true }] }), null);
  const late = [{ id: 7, title: 'Return the books', day: '2026-12-26' }], b = nudge({ now, tasks: late }); assert.match(b.text, /Return the books.*Saturday/); assert.strictEqual(nudge({ now, tasks: late, had: { other: +now - 20 * 60000 } }), null, 'not twice within three quarters of an hour'); assert.strictEqual(nudge({ now: new Date(2026, 11, 28, 23, 0), tasks: late }), null);
  const brief = { day: '2026-12-28', items: [{ in: 'offers', title: 'Reply to Nora', note: 'About Saturday' }, { in: 'offers', title: 'x', done: true }, { in: 'today', title: 'y' }] }, m = new Date(2026, 11, 28, 9, 0); assert.match(nudge({ now: m, brief }).text, /one thing I can take off/); assert.strictEqual(nudge({ now: m, brief: { ...brief, day: '2026-12-27' } }), null);
  assert.deepStrictEqual(plateOf(brief, ['Gmail']).map((c) => [c.name, c.from]), [['Reply to Nora', ['Gmail']]]); assert.deepStrictEqual(Object.keys(keep({ old: +now - 9 * 864e5, new: +now }, +now)), ['new']);
});

test('did you ask for an agent yourself?', () => {
  for (const t of ['get an agent to look at the competitors of this exact website', 'Send somebody to find me microphones', 'compare these in the background', 'envoie un agent chercher ça', 'fais-le en arrière-plan']) assert.ok(asksCrew(t), t);
  for (const t of ['What does this page say?', 'compare these three', 'qu’est-ce que ça veut dire ?']) assert.ok(!asksCrew(t), t);
});
