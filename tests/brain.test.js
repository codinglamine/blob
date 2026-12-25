const test = require('node:test');
const assert = require('node:assert');
const { EventEmitter } = require('events');
const path = require('path');
const { Brain, clean, hintOf } = require('../src/brain');

// A pretend Claude: remembers what it was started with and told, and says what the test wants.
function setup(settings = {}) {
  const made = [], happened = [];
  const start = (exe, args, options) => {
    const p = new EventEmitter(); Object.assign(p, { args, options, told: [], stdout: new EventEmitter(), stderr: new EventEmitter(), kill() { this.dead = true; } });
    p.stdout.setEncoding = p.stderr.setEncoding = () => {};
    p.stdin = Object.assign(new EventEmitter(), { write: (l) => p.told.push(JSON.parse(l)), end() {} });
    p.say = (...m) => p.stdout.emit('data', m.map((x) => JSON.stringify(x)).join('\n') + '\n');
    p.text = (t) => p.say({ type: 'stream_event', event: { type: 'content_block_start', content_block: { type: 'text' } } }, { type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text: t } } });
    p.done = () => p.say({ type: 'result', subtype: 'success', is_error: false, result: '' });
    made.push(p); return p;
  };
  const s = { model: 'balanced', hints: true, ...settings };
  const b = new Brain({ settings: () => s, tell: (w) => happened.push(w), start, home: path.join(__dirname, '..', 'src') });
  return { b, made, happened, s };
}
const told = (p) => require('node:fs').readFileSync(p.args[p.args.indexOf('--system-prompt-file') + 1], 'utf8');
const words = (m) => m.message.content.map((c) => c.text || c.type).join('\n');

test('it may only search the web, and leaves nothing behind', () => {
  process.env.ANTHROPIC_API_KEY = 'x';
  const { b, made, s } = setup(); s.plan = true; b.warm(); s.plan = false; b.warm(); delete process.env.ANTHROPIC_API_KEY;
  const a = made[0].args, after = (f) => a[a.indexOf(f) + 1];
  assert.equal(after('--tools'), 'WebSearch'); assert.equal(after('--allowedTools'), 'WebSearch');
  for (const f of ['--strict-mcp-config', '--safe-mode', '--no-session-persistence']) assert.ok(a.includes(f), f);
  assert.ok(!a.some((x) => /dangerously|bypass/i.test(x)));
  assert.equal(made[0].options.env.ANTHROPIC_API_KEY, undefined); // only your plan: never a key that costs money
  assert.equal(made[1].options.env.ANTHROPIC_API_KEY, 'x'); // otherwise Claude Code decides how you sign in
});
test('a question, words as they come, an answer; the next one goes to the same Claude', () => {
  const { b, made, happened } = setup();
  b.ask({ text: 'Hi there' }); assert.ok(b.busy);
  made[0].text('Hel'); assert.equal(b.draft, 'Hel'); assert.equal(b.step, 'write');
  made[0].done();
  assert.ok(!b.busy); assert.equal(happened.at(-1), 'answered'); assert.equal(b.chat.msgs.at(-1).text, 'Hel'); assert.equal(b.chat.title, 'Hi there');
  b.ask({ text: 'And then?' }); assert.equal(made.length, 1); assert.ok(words(made[0].told[1]).endsWith('And then?')); assert.match(words(made[0].told[1]), /^<now>.*No timers are running/);
});
test('stop, then go on: a new Claude is told what was said before', () => {
  const { b, made } = setup();
  b.ask({ text: 'one', seen: true, pics: [{ type: 'image/jpeg', data: 'AAAA' }], thumb: 't' });
  assert.deepEqual(made[0].told[0].message.content.map((c) => c.type), ['image', 'text', 'text', 'text']); // the picture, what it is, the time, the question
  made[0].text('half an ans'); b.stop();
  assert.ok(made[0].dead && !b.busy); assert.deepEqual(b.chat.msgs.map((m) => m.role), ['user', 'claude', 'note']);
  b.ask({ text: 'go on' }); assert.equal(made.length, 2);
  const told = words(made[1].told[0]); assert.match(told, /one/); assert.match(told, /half an ans/); assert.match(told, /can no longer see/); assert.ok(!told.includes('AAAA'));
});
test('try again asks the same thing, with the same picture, and forgets the first answer', () => {
  const { b, made } = setup();
  b.ask({ text: 'q', pics: [{ type: 'image/png', data: 'BBBB' }] }); made[0].text('bad'); made[0].done(); b.again();
  assert.equal(made.length, 2); const told = made[1].told[0].message.content; assert.equal(told[0].source.data, 'BBBB'); assert.ok(!words(made[1].told[0]).includes('bad')); assert.equal(b.chat.msgs.length, 1);
});
test('the hint mark is counted and never shown', () => {
  assert.equal(clean('Try x.\n\n{{hint 2}}'), 'Try x.'); assert.equal(hintOf('Try x.\n{{hint 2}}'), 2);
  for (const half of ['{', '{{', '{{h', '{{hint', '{{hint 2', '{{hint 2}']) assert.equal(clean('Try x.\n' + half), 'Try x.', half);
  assert.equal(clean('a set {1, 2}'), 'a set {1, 2}'); assert.equal(clean('use {{ name }}'), 'use {{ name }}');
  const { b, made } = setup(); b.ask({ text: 'q' }); made[0].text('Look at the root.\n\n{{hint 3}}'); made[0].done();
  assert.equal(b.chat.msgs.at(-1).hint, 3); assert.equal(b.chat.msgs.at(-1).text, 'Look at the root.');
});
test('hints off: the rule about exercises is not sent; a changed setting starts a new Claude', () => {
  const { b, made, s } = setup({ hints: false }); b.warm(); assert.ok(!told(made[0]).includes('hints first'));
  s.hints = true; b.warm(); assert.equal(made.length, 2); assert.ok(told(made[1]).includes('hints first'));
});
test('when it goes wrong it says so, in words that help', () => {
  const { b, made, happened } = setup();
  b.ask({ text: 'q' }); made[0].say({ type: 'result', is_error: true, result: 'Please run /login' }); assert.match(b.chat.msgs.at(-1).text, /isn’t signed in/); assert.equal(happened.at(-1), 'failed');
  b.ask({ text: 'q' }); made[1].emit('error', new Error('ENOENT')); assert.match(b.chat.msgs.at(-1).text, /isn’t installed/);
  b.ask({ text: 'q' }); made[2].emit('close', 1); assert.equal(b.chat.msgs.at(-1).role, 'error'); assert.ok(!b.busy);
});
test('a new chat while it answers: the old answer does not land in it', () => {
  const { b, made } = setup(); b.ask({ text: 'q' }); made[0].text('late'); b.fresh(); made[0].done(); assert.equal(b.chat.msgs.length, 0); assert.ok(!b.busy);
});
test('you go on talking while it thinks: the question comes back whole, and what was said before stays', () => {
  const { b, made } = setup(); b.ask({ text: 'What is inertia?' }); made[0].text('Staying as you are.'); made[0].done();
  b.ask({ text: 'typed' }); assert.equal(b.takeBack(), null); made.at(-1).text('Ok.'); made.at(-1).done();
  b.ask({ text: 'I was thinking', spoken: true }); made.at(-1).text('Abo'); const q = b.takeBack();
  assert.equal(q.text, 'I was thinking'); assert.ok(!b.busy && made.at(-1).dead); assert.deepEqual(b.chat.msgs.map((m) => m.text), ['What is inertia?', 'Staying as you are.', 'typed', 'Ok.']);
  b.ask({ text: 'I was thinking about mass', spoken: true }); const told = words(made.at(-1).told.at(-1)); assert.match(told, /Staying as you are/); assert.match(told, /I was thinking about mass/); assert.equal(b.takeBack().text, 'I was thinking about mass'); assert.equal(b.takeBack(), null);
});
test('the line hangs: it asks once more by itself, and a slow answer that has begun is left alone', async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), { b, made, happened } = setup(); b.slow = 40;
  b.ask({ text: 'Hi', seen: true, pics: [{ type: 'image/jpeg', data: 'AAAA' }], thumb: 't' }); await wait(160); assert.equal(made.length, 2); assert.ok(made[0].dead); assert.ok(b.busy);
  assert.equal(b.chat.msgs.length, 1); assert.equal(b.chat.msgs[0].thumb, 't'); assert.match(words(made[1].told[0]), /image[\s\S]*Hi$/); await wait(160); assert.equal(made.length, 2); // only once
  made[1].text('Hello'); made[1].done(); assert.equal(happened.at(-1), 'answered'); assert.equal(b.chat.msgs.at(-1).text, 'Hello');
  b.ask({ text: 'And?' }); made[1].text('Well'); await wait(160); assert.equal(made.length, 2); assert.equal(b.draft, 'Well'); b.stop(true); await wait(120); assert.equal(made.length, 2); assert.ok(!b.busy);
});

test('Claude always starts: what it is told is too long for one line in Windows, so that stands in a file', () => {
  let args; const io = () => Object.assign(new EventEmitter(), { setEncoding() {}, write() {}, end() {} }), all = { model: 'balanced', hints: true, steps: true, files: true, hands: true, character: 'sunny' };
  const b = new Brain({ settings: () => all, friends: () => ({ notch: true, ridge: true }), notes: () => 'x'.repeat(9000), accounts: () => ['Gmail', 'Notion', 'Todoist'], tell() {}, start: (p, a) => { args = a; return Object.assign(new EventEmitter(), { stdout: io(), stderr: io(), stdin: io(), kill() {} }); }, home: path.join(__dirname, '..', 'src') });
  b.warm(); assert.ok(args.join(' ').length < 4000, 'the line stays short'); const told = require('node:fs').readFileSync(args[args.indexOf('--system-prompt-file') + 1], 'utf8'); assert.ok(told.length > 32767); assert.ok(told.includes('x'.repeat(9000)));
});
test('only when Claude Code is not there does it say so', () => {
  const { notStarted } = require('../src/env'); assert.match(notStarted({ code: 'ENOENT' }), /isn’t installed/); assert.match(notStarted({ code: 'ENAMETOOLONG' }), /didn’t start \(ENAMETOOLONG\)/);
});
