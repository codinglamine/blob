const test = require('node:test');
const assert = require('node:assert');
const { Tasks, whenOf, jobsIn, taskish } = require('../src/tasks');
const { Errand, HOME } = require('../src/errand');
const { EventEmitter } = require('node:events');
const { PassThrough } = require('node:stream');
const { clean } = require('../src/marks');
const now = new Date(2026, 11, 24, 14, 0); // a Thursday
const show = (w) => [w.title, w.due && `${w.due.getDate()}/${w.due.getMonth() + 1} ${w.due.getHours()}:${w.due.getMinutes()}`, w.timed];

test('what you type says what and when', () => {
  const t = (s) => show(whenOf(s, now));
  assert.deepEqual(t('maths tomorrow at 5pm'), ['maths', '25/12 17:0', true]); assert.deepEqual(t('call Sam on monday'), ['call Sam', '28/12 0:0', false]);
  assert.deepEqual(t('read chapter 3'), ['read chapter 3', null, false]); assert.deepEqual(t('gym 18:30'), ['gym', '24/12 18:30', true]); assert.deepEqual(t('gym at 9:00'), ['gym', '25/12 9:0', true]);
  assert.deepEqual(t('film tonight'), ['film', '24/12 20:0', true]); assert.deepEqual(t('thursday essay'), ['essay', '31/12 0:0', false]); assert.deepEqual(t('today'), ['today', '24/12 0:0', false]); assert.deepEqual(t('buy 12 eggs'), ['buy 12 eggs', null, false]);
});
test('what Claude writes down for it, and nothing that can’t be', () => {
  const j = jobsIn('Sure.\n{{task Hand in maths | 2026-12-28 17:00}}\n{{task Buy milk}}\n{{task Read | 2026-12-27}}\n{{task No | 2026-02-31}}\n{{task Odd | soon}}\n{{done 3}}');
  assert.deepEqual(j.map((x) => (x.done ? x.done : show(x))), [['Hand in maths', '28/12 17:0', true], ['Buy milk', null, false], ['Read', '27/12 0:0', false], ['Odd', null, false], 3]);
  const all = 'It’s on your list.\n{{task Hand in maths | 2026-12-28 17:00}}\n{{done 3}}'; for (let i = 1; i <= all.length; i++) assert.ok(!/\{|task|done/.test(clean(all.slice(0, i))), clean(all.slice(0, i)));
});
test('your list only goes along when it is about that', () => {
  for (const t of ['What do I have to do today?', 'remind me to call Sam', 'add it to my list', 'What’s on tomorrow?', 'tick off the maths one', 'I need to hand in my essay on Friday']) assert.ok(taskish(t), t);
  for (const t of ['Why is the sky blue?', 'Solve y′ = 2y', 'What does this error mean?']) assert.ok(!taskish(t), t);
});
test('a question doesn’t wait long for a list that is there already, and says from when it is', async () => {
  let answer; const errand = { do_: () => new Promise((yes) => { answer = () => yes({ tasks: [{ id: 'a', content: 'Maths', dueDate: '2026-12-24' }, { id: 'b', content: 'Essay', dueDate: '2026-12-28' }] }); }) }, t = new Tasks({ errand, now: () => now });
  let there = false; const first = t.ready(20, 5000).then(() => { there = true; }); await new Promise((r) => setTimeout(r, 60)); assert.equal(there, false); answer(); await first; assert.equal(t.list.length, 2); assert.ok(!/as it was/.test(t.story())); // nothing yet: that is worth waiting for
  t.put([{ id: 'a', title: 'Maths', due: now, timed: false }]); t.at = Date.now() - 40 * 60000; const from = Date.now(); await t.ready(30, 5000); assert.ok(Date.now() - from < 1000);
  assert.match(t.story(), /^\(as it was at \d\d:\d\d; it is being read again\)\n1\. Maths/); answer(); await t.busy; assert.equal(t.told.length, 1); assert.equal(t.list.length, 2); assert.ok(!t.old); // number 1 is still what Claude was told
});
test('your list from Todoist: read, added to, ticked off, and nothing sent that you took back', async () => {
  const calls = []; let say = {}; const errand = { do_: async (name, input) => { calls.push([name, input]); const r = say[name]; if (r instanceof Error) throw r; return typeof r === 'function' ? r(input) : r || {}; } }, t = new Tasks({ errand, now: () => now });
  say['find-tasks'] = { tasks: [{ id: 'c', content: 'Maths', dueDate: '2026-12-24T17:00:00' }, { id: 'a', content: 'Late [one](https://x.y)', dueDate: '2026-12-20' }, { id: 'd', content: 'Some day' }, { id: 'c', content: 'Maths', dueDate: '2026-12-24' }] };
  await Promise.all([t.load(), t.load()]); assert.equal(calls.length, 1); await t.load(); assert.equal(calls.length, 1);
  assert.deepEqual(t.rows().map((d) => [d.name, d.rows.map((r) => [r.title, r.time, r.late])]), [['Earlier', [['Late one', '20 Dec', true]]], ['Today', [['Maths', '17:00', false]]], ['No date', [['Some day', '', false]]]]); assert.equal(t.today.length, 2);
  assert.equal(t.story(), '1. Late one (Sun 20 Dec)\n2. Maths (Thu 24 Dec 17:00)\n3. Some day (no date)');
  calls.length = 0; say['add-tasks'] = (b) => ({ tasks: b.tasks.map((x, i) => ({ id: 'n' + i })) }); await t.work([{ title: 'Essay', due: new Date(2026, 11, 28, 17), timed: true }, { done: 1 }, { title: 'Milk' }]);
  assert.deepEqual(calls, [['add-tasks', { tasks: [{ content: 'Essay', dueString: '2026-12-28 17:00' }, { content: 'Milk' }] }]]); assert.ok(t.find('n0') && t.loose[0].id === 'n1');
  t.tick('c'); t.tick('c'); say['complete-tasks'] = { completed: ['a'], failures: [] }; await t.flush(); assert.deepEqual(calls.slice(1), [['complete-tasks', { ids: ['a'] }]]); assert.ok(!t.find('a') && t.find('c'));
  say['complete-tasks'] = new Error('No.'); t.tick('c'); await t.flush(); assert.ok(t.find('c') && /not ticked off/.test(t.error) && !t.going.size);
  say['find-tasks'] = Object.assign(new Error('Not connected.'), { off: true }); await t.load(true); assert.ok(!t.on && t.error === 'Not connected.');
});
test('the errand: three things only, no other account, and what Todoist said word for word', async () => {
  const runs = [], kept = {}; let how = {};
  const start = (exe, args) => { const p = new EventEmitter(); Object.assign(p, { args, stdin: new PassThrough(), stdout: new PassThrough(), dead: false, kill() { p.dead = true; } }); runs.push(p); const say = (o) => p.stdout.write(JSON.stringify(o) + '\n');
    p.stdin.on('data', (d) => { const text = JSON.parse(d).message.content[0].text, name = /Call (\S+)/.exec(text)[1], input = JSON.parse(text.split('\n')[1]); say({ type: 'system', subtype: 'init', mcp_servers: (how.servers || ['claude.ai Todoist']).filter((n) => !args.join().includes(n + '"')).map((name) => ({ name })), tools: how.tools || [HOME + 'find-tasks', HOME + 'add-tasks', HOME + 'complete-tasks'] }); if (p.dead || how.quiet) return;
      say({ type: 'assistant', message: { content: [{ type: 'tool_use', id: 'u', name, input: how.other || { ...input, user_intent: 'x' } }] } }); say({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'u', is_error: !!how.bad, content: [{ type: 'text', text: '{"tasks":[1]}' }] }] } }); say({ type: 'result' }); }); return p; };
  const e = new Errand({ store: { read: (n) => kept[n], write: (n, v) => { kept[n] = v; } }, program: () => 'claude', start, longest: 200 }), deny = (p) => JSON.parse(p.args[p.args.indexOf('--settings') + 1]).deniedMcpServers.map((x) => x.serverName);
  assert.deepEqual(await Promise.all([e.do_('find-tasks', { a: 1 }), e.do_('add-tasks', { b: 2 })]), [{ tasks: [1] }, { tasks: [1] }]); assert.equal(runs.length, 1);
  const a = runs[0].args; assert.equal(a[a.indexOf('--tools') + 1], ''); assert.equal(a[a.indexOf('--allowedTools') + 1], ['find-tasks', 'add-tasks', 'complete-tasks'].map((n) => HOME + n).join(',')); assert.ok(deny(runs[0]).includes('claude.ai Gmail') && !deny(runs[0]).includes('claude.ai Todoist')); assert.ok(a[a.indexOf('--disallowedTools') + 1].includes(HOME + 'delete-object'));
  e.end(); how = { servers: ['claude.ai Todoist', 'claude.ai Bank'] }; await e.do_('find-tasks', {}); assert.equal(runs.length, 3); assert.ok(runs[1].dead && deny(runs[2]).includes('claude.ai Bank') && kept['todoist.json'].others.includes('claude.ai Bank'));
  how = { other: { ids: ['wrong'] } }; await assert.rejects(e.do_('complete-tasks', { ids: ['a'] }), /Something else/); how = { bad: true }; await assert.rejects(e.do_('add-tasks', {}), /turned it down/);
  how = { tools: [] }; await assert.rejects(e.do_('find-tasks', {}), (x) => x.off === true); how = { quiet: true }; await assert.rejects(e.do_('find-tasks', {}), /too long/); how = {}; assert.deepEqual(await e.do_('find-tasks', {}), { tasks: [1] }); e.end();
});

test('something that comes back, and a reminder here for a task from your phone', async () => {
  const j = jobsIn('Ok.\n{{task Water the plants | every monday at 17:00}}\n{{task Run | Every day}}\n{{task Bad | every; drop it}}'); assert.deepEqual(j.map((x) => [x.title, x.every || '']), [['Water the plants', 'every monday at 17:00'], ['Run', 'Every day'], ['Bad', '']]);
  const w = whenOf('water the plants every monday at 5pm', now); assert.deepEqual([w.title, w.every, w.due], ['water the plants', 'every monday at 5pm', null]); assert.equal(whenOf('every little thing', now).every, undefined);
  let at = now; const sent = [], t = new Tasks({ now: () => at, errand: { do_: async (name, input) => { sent.push([name, input]); return name === 'add-tasks' ? { tasks: [{ id: 'n' }] } : { tasks: [{ id: 'p', content: 'Call the florist', dueDate: '2026-12-24T15:00:00' }, { id: 'q', content: 'Some time today', dueDate: '2026-12-24' }] }; } } });
  await t.add(j.slice(0, 1)); assert.deepEqual(sent[0][1].tasks, [{ content: 'Water the plants', dueString: 'every monday at 17:00' }]); assert.equal(sent[1][0], 'find-tasks');
  assert.equal(t.ringing().length, 0); at = new Date(2026, 11, 24, 15, 0, 5); assert.deepEqual(t.ringing().map((x) => x.title), ['Call the florist']); assert.equal(t.ringing().length, 0); // once
  const late = new Tasks({ now: () => new Date(2026, 11, 24, 16, 0), errand: { do_: async () => ({ tasks: [{ id: 'p', content: 'Call the florist', dueDate: '2026-12-24T15:00:00' }] }) } }); await late.load(); assert.equal(late.ringing().length, 0); // an hour ago: no use any more
});
