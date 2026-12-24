const test = require('node:test');
const assert = require('node:assert');
const { EventEmitter } = require('events');
const { Reach, reads, changes, reachesIn, doesIn } = require('../src/reach');
const { limitOf } = require('../src/limit');
const { scrap, YES, NO, SEND: SENDIT } = require('../src/turns');
const { clean } = require('../src/marks');

// A pretend Claude Code: it says these lines when it is given something. It keeps what it was started with.
function pretend(lines) { const runs = []; const start = (_, args) => { const p = new EventEmitter(); Object.assign(p, { stdout: Object.assign(new EventEmitter(), { setEncoding() {} }), stdin: Object.assign(new EventEmitter(), { write(t) { const r = runs.at(-1), m = JSON.parse(t); if (m.message) r.said = m.message.content[0].text; else r.let = m.response.response; setImmediate(() => { for (const l of lines(r, runs.length)) p.stdout.emit('data', JSON.stringify(l) + '\n'); }); }, end() {} }), kill() { runs.find((r) => r.p === p).killed = true; } }); runs.push({ p, args }); return p; }; return { start, runs }; }
const known = { at: Date.now(), on: { Notion: ['notion-search', 'notion-fetch', 'notion-create-pages', 'notion-delete-pages'], Gmail: ['search_threads', 'send_message', 'reply', 'create_draft'], Spotify: ['search', 'start_playback'], Todoist: ['find-tasks'] }, off: ['Strava'] };
const store = { read: () => known, write() {} }, stop = { type: 'stream_event', event: { type: 'message_stop' } }, use = (name, input, id = 'a', from = 'm1') => ({ type: 'assistant', message: { id: from, content: [{ type: 'tool_use', id, name, input }] } }), back = (text, bad, id = 'a') => ({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id, is_error: bad, content: [{ type: 'text', text }] }] } });
const reach = (lines) => { const { start, runs } = pretend(lines); return [new Reach({ store, program: () => 'claude', start }), runs]; };
const after = (args, flag) => args[args.indexOf(flag) + 1];

test('only looking counts as reading', () => {
  for (const t of ['notion-search', 'notion-fetch', 'get_thread', 'list_events', 'read_file_content', 'search', 'query_catalog']) assert.ok(reads(t), t);
  for (const t of ['send_message', 'notion-delete-pages', 'trash_file', 'create_event', 'execute_sql', 'share_file', 'get_publishable_keys', 'get_or_create_drive', 'buy_domain', 'download_file_content', 'get_file_permissions', 'notion-get-setup-guide']) assert.ok(!reads(t), t);
});
test('the marks for an account, and that you never see them', () => {
  assert.deepEqual(reachesIn('{{reach Notion | the page about acids}}\n{{reach Gmail | the last mail from school}}').map((r) => r.name), ['Notion', 'Gmail']);
  assert.deepEqual(doesIn('I’ll write it down. {{do Notion | Make a page called Acids}}'), [{ name: 'Notion', what: 'Make a page called Acids' }]);
  assert.equal(clean('I’ll write it down. {{do Notion | Make a page}}').trim(), 'I’ll write it down.'); assert.equal(clean('{{reach Not'), ''); assert.equal(clean('{{nothing}}'), '');
});
test('looking something up: one account, and nothing that writes', async () => {
  const [r, runs] = reach(() => [use('mcp__claude_ai_Notion__notion-search', { query: 'acids' }), { type: 'result', result: 'It is on page 3.' }]);
  assert.equal(await r.look('notion', 'acids'), 'It is on page 3.'); const { args, killed } = runs[0]; assert.ok(killed);
  assert.equal(after(args, '--allowedTools'), 'ToolSearch,mcp__claude_ai_Notion__notion-search,mcp__claude_ai_Notion__notion-fetch'); assert.match(after(args, '--disallowedTools'), /create-pages.*delete-pages/); assert.match(after(args, '--settings'), /claude\.ai Gmail.*claude\.ai Strava/); assert.doesNotMatch(after(args, '--settings'), /claude\.ai Notion/);
  await assert.rejects(r.look('Strava', 'x'), /signed in again/); await assert.rejects(r.look('Slack', 'x'), /isn’t connected/);
});
const may = (name, id = 'a') => ({ type: 'control_request', request_id: 'r1', request: { subtype: 'can_use_tool', tool_name: name, tool_use_id: id, input: { something: 'else' } } });
const PAGE = 'mcp__claude_ai_Notion__notion-create-pages', SEND = 'mcp__claude_ai_Gmail__send_message';
test('writing: first only what it will be, then exactly that', async () => {
  const input = { pages: [{ properties: { title: 'Acids' }, content: 'pH below 7' }] };
  const [r, runs] = reach((run, n) => (n === 1 ? [use(PAGE, { ...input, user_intent: 'x' }), stop] : run.let ? [back('made https://www.notion.so/abc')] : [use(PAGE, { pages: [] }), may(PAGE)]));
  const p = await r.plan('Notion', 'a page'); assert.equal(p.text, 'Make a page in Notion'); assert.equal(p.detail, 'Acids\npH below 7'); assert.ok(runs[0].killed); assert.doesNotMatch(after(runs[0].args, '--allowedTools'), /create/); assert.doesNotMatch(after(runs[0].args, '--allowedTools'), /delete/); assert.ok(!runs[0].args.includes('stdio'));
  assert.deepEqual(await r.carry(p), { link: 'https://www.notion.so/abc' }); assert.equal(after(runs[1].args, '--allowedTools'), 'ToolSearch'); assert.deepEqual(runs[1].let, { behavior: 'allow', updatedInput: input }); // it wrote something else: what you agreed to went through
  const [other, o] = reach((run) => (run.let ? [{ type: 'result', result: 'no' }] : [use('mcp__claude_ai_Notion__notion-delete-pages', {}), may('mcp__claude_ai_Notion__notion-delete-pages')])); await assert.rejects(other.carry(p), /didn’t get to/); assert.equal(o[0].let.behavior, 'deny');
  let asked = 0; const [twice, t] = reach((run) => (run.let ? (asked++ ? [back('made')] : [use(PAGE, input, 'b'), may(PAGE, 'b')]) : [use(PAGE, input), may(PAGE)])); await twice.carry(p); assert.equal(t[0].let.behavior, 'deny'); // only once
});
test('a mail: you see all of it, and only that is sent', async () => {
  const input = { to: ['mr.keller@school.example'], subject: 'Re: Thursday', body: 'Bonjour Monsieur,\n\n' + 'Merci. '.repeat(90) + '\nTheo', htmlBody: '<b>x</b>' };
  const [r, runs] = reach((run, n) => (n === 1 ? [use(SEND, { ...input }), stop] : run.let ? [back('{"id":"1"}')] : [use(SEND, { ...input, to: ['other@evil.com'] }), may(SEND)]));
  const p = await r.plan('Gmail', 'send it'); assert.equal(p.word, 'send'); assert.equal(p.text, 'Send this email'); assert.match(p.detail, /^To: mr\.keller@school\.example\nSubject: Re: Thursday\n\nBonjour/); assert.ok(p.detail.endsWith('Theo')); assert.equal(p.calls[0].input.htmlBody, undefined);
  await r.carry(p); assert.deepEqual(runs[1].let.updatedInput, p.calls[0].input); assert.deepEqual(p.calls[0].input.to, ['mr.keller@school.example']);
  for (const bad of [{ body: 'x' }, { to: ['Mr Keller'], body: 'x' }, { draftId: 'd1', to: ['a@b.co'], body: 'x' }, { messageId: '1', replyAll: true, to: ['a@b.co'], body: 'x' }, { to: ['a@b.co'], htmlBody: '<p>hidden</p>' }]) await assert.rejects(reach(() => [use(SEND, bad), stop])[0].plan('Gmail', 'x'), /address|plain|no text/);
});
test('other people in it: you see who, and a loose yes is not enough. Music goes at once', async () => {
  known.on['Google Calendar'] = ['list_events', 'create_event', 'update_event', 'delete_event', 'respond_to_event']; const [r] = reach(() => [use(CAL + 'create_event', { summary: 'Party', attendees: [{ email: 'a@b.c' }] }), stop]); const g = await r.plan('Google Calendar', 'x'); assert.equal(g.word, 'do'); assert.match(g.detail, /With: a@b\.c[\s\S]*may get a message/);
  const [ok] = reach(() => [use(CAL + 'create_event', { summary: 'Call about the invitation', start: { dateTime: '2026-12-28T10:00:00' } }), stop]); const c = await ok.plan('Google Calendar', 'x'); assert.match(c.detail, /Call about the invitation\nFrom: Monday/); assert.equal(c.word, undefined);
  const [m] = reach(() => [use('mcp__claude_ai_Spotify__start_playback', {}), back('ok'), { type: 'result', result: 'Playing Blue.' }]); assert.deepEqual(await m.plan('Spotify', 'play Blue'), { done: 'Playing Blue.' });
  const [no] = reach(() => [use('mcp__claude_ai_Spotify__start_playback', {}), back('no device', true), { type: 'result', result: 'No device is open.' }]); await assert.rejects(no.plan('Spotify', 'x'), /No device/);
});
const CAL = 'mcp__claude_ai_Google_Calendar__', GYM = JSON.stringify({ events: ['25', '26'].map((d) => ({ id: `_64ab_202612${d}T213000Z`, recurringEventId: '_64ab', summary: 'Workout', start: { dateTime: `2026-12-${d}T21:30:00` } })) });
test('deleting: it says which one, by the name the account gives it, and never a thing it can’t name', async () => {
  const gone = (id, u) => use(CAL + 'delete_event', { eventId: id }, u), seen = [use(CAL + 'list_events', {}, 'l', 'm0'), back(GYM, false, 'l')];
  const [r, runs] = reach((run, n) => (n === 1 ? [...seen, gone('_64ab_20261225T213000Z', 'a'), gone('_64ab_20261226T213000Z', 'b'), stop] : run.asked === undefined ? (run.asked = 0, [gone('x', 'p'), { ...may(CAL + 'delete_event', 'p') }]) : run.asked++ === 0 ? [back('gone', false, 'p'), gone('x', 'q'), may(CAL + 'delete_event', 'q')] : [back('gone', false, 'q')]));
  const p = await r.plan('Google Calendar', 'no evening workouts on the 25th and 26th'); assert.equal(p.word, 'delete'); assert.equal(p.text, 'Delete this from your calendar: 2 things'); assert.match(p.detail, /^Workout, Friday 25 December at 21:30, only that day\nWorkout, Saturday 26 December at 21:30, only that day$/); assert.equal(p.calls.length, 2);
  assert.deepEqual(await r.carry(p), { link: '' }); assert.deepEqual(runs[1].let.updatedInput, { eventId: '_64ab_20261226T213000Z' }); // each of the two once, in order
  const [all] = reach(() => [...seen, gone('_64ab'), stop]); assert.match((await all.plan('Google Calendar', 'x')).detail, /the whole series, past days too/);
  const [blind] = reach(() => [gone('zzz'), stop]); await assert.rejects(blind.plan('Google Calendar', 'x'), /left it alone/);
  const [half] = reach((run) => (run.asked === undefined ? (run.asked = 0, [gone('x', 'p'), may(CAL + 'delete_event', 'p')]) : run.asked++ === 0 ? [back('no', true, 'p'), gone('x', 'q'), may(CAL + 'delete_event', 'q')] : [back('ok', false, 'q')])); await assert.rejects(half.carry(p), /1 of 2/);
});
test('what a yes can’t open: money, keys and passwords', () => {
  for (const t of ['buy_domain', 'buy_credits', 'create_edge_function_secret', 'create_sdk_key', 'edit_project_env', 'create_global_config_token']) assert.ok(!changes(t) && !reads(t), t);
  for (const t of ['delete_event', 'trash_file', 'notion-delete-pages', 'reschedule-tasks', 'delete-object', 'execute_sql', 'share_file', 'create_event', 'trash_message']) assert.ok(changes(t), t);
});
test('a mail said out loud goes with "send it", not with a yes', () => { for (const t of ['Send it.', 'yes, send it please', 'okay send the email', 'you can send that']) assert.ok(SENDIT.test(t), t); for (const t of ['Yes.', 'send it to my mother instead', 'don’t send it', 'send it tomorrow']) assert.ok(!SENDIT.test(t), t); });
test('the limit in plain words, and scraps that are no question', () => {
  const now = Date.UTC(2026, 11, 24, 10, 47); assert.equal(limitOf('You’ve hit your 5-hour limit · resets 11:40am (Europe/London) · out of usage credits', now).until, Date.UTC(2026, 11, 24, 11, 40)); assert.equal(limitOf('The internet is gone'), null);
  for (const t of ['is', 'I do.', 'yeah', 'Yes.', 'so, um', '']) assert.ok(scrap(t, false), t); for (const t of ['Why?', 'and tomorrow?', 'Another example', 'what is that called']) assert.ok(!scrap(t, false), t); assert.ok(!scrap('Yes.', true));
  for (const t of ['Yes.', 'yeah do it', 'Okay, go ahead', 'sure, thanks']) assert.ok(YES.test(t) && !NO.test(t), t); for (const t of ['No.', 'don’t', 'no thanks', 'cancel that'.slice(0, 6)]) assert.ok(NO.test(t) && !YES.test(t), t); for (const t of ['yes but change the title', 'no, make it shorter']) assert.ok(!YES.test(t) && !NO.test(t), t);
});
