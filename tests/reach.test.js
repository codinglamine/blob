const test = require('node:test');
const assert = require('node:assert');
const { EventEmitter } = require('events');
const { Reach, reads, changes, reachesIn, doesIn, keepFile, wantsFile, SHOWS } = require('../src/reach');
const { mailish, accountIn, mailRows, mailStory, mailPage, mailWords, wantsMail } = require('../src/mail'), fs = require('fs'), os = require('os'), path = require('path');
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
  assert.deepEqual(await r.carry(p), { link: 'https://www.notion.so/abc', saved: [], paths: [] }); assert.equal(after(runs[1].args, '--allowedTools'), 'ToolSearch'); assert.deepEqual(runs[1].let, { behavior: 'allow', updatedInput: input }); // it wrote something else: what you agreed to went through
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
  assert.deepEqual(await r.carry(p), { link: '', saved: [], paths: [] }); assert.deepEqual(runs[1].let.updatedInput, { eventId: '_64ab_20261226T213000Z' }); // each of the two once, in order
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
  for (const t of ['is', 'One.', 'Now.', 'I do.', 'yeah', 'Yes.', 'so, um', '']) assert.ok(scrap(t, false), t); for (const t of ['Why?', 'and tomorrow?', 'Another example', 'what is that called']) assert.ok(!scrap(t, false), t); assert.ok(!scrap('Yes.', true)); assert.ok(!scrap('One.', true)); assert.ok(!scrap('Pourquoi ?', false));
  for (const t of ['Yes.', 'yeah do it', 'Okay, go ahead', 'sure, thanks']) assert.ok(YES.test(t) && !NO.test(t), t); for (const t of ['No.', 'don’t', 'no thanks', 'cancel that'.slice(0, 6)]) assert.ok(NO.test(t) && !YES.test(t), t); for (const t of ['yes but change the title', 'no, make it shorter']) assert.ok(!YES.test(t) && !NO.test(t), t);
});
const LIST = JSON.stringify({ threads: [{ id: 't1', messages: [{ id: 'm9', sender: 'theo@school.example', addressDisplayNames: [{ displayName: 'Theo Keller', emailAddress: 'theo@school.example' }], internalDate: '1798200000000', subject: 'Lab report', snippet: 'Can you   send me page 2?', labelIds: ['INBOX', 'UNREAD'] }] }, { id: 't2', messages: [{ id: 'm8', sender: 'shop@x.example', subject: 'Sale', labelIds: ['CATEGORY_PROMOTIONS'] }] }] });
test('new mail: the list as Gmail gives it, and the small Claude is ready before you have finished', async () => {
  const l = mailStory(mailRows(LIST)).split('\n'); assert.equal(l.length, 2); assert.match(l[0], /^m1 Theo Keller <theo@school\.example> \| .+ \| Lab report \| Can you send me page 2\? \| unread \| id m9$/); assert.match(l[1], /advert/); assert.equal(mailRows('{"id":"1"}'), null); assert.equal(mailRows('no'), null);
  const [r, runs] = reach(() => [use('mcp__claude_ai_Gmail__search_threads', { query: 'in:inbox' }), back(LIST), { type: 'result', result: 'a long story' }]);
  r.ready('Gmail'); r.ready('Gmail'); assert.equal(runs.length, 1); assert.equal(runs[0].said, undefined); assert.equal((await r.newest('check my email'))[0].name, 'Theo Keller'); assert.equal(runs.length, 1); assert.match(runs[0].said, /check my email/); assert.ok(runs[0].killed);
  const words = await r.look('Gmail', 'x'); assert.match(words, /Lab report/); assert.ok(!/internalDate":null|a long story|threadId/.test(words)); assert.equal(runs.length, 2); // a question of Claude's own gets what Gmail gave, without a second Claude that writes it all again
});
test('which questions are about mail, and only about looking', () => {
  for (const t of ['Could you check my email please?', 'Any new mails?', 'What’s in my inbox', 'Did Theo send me an email?'.replace('send', 'get'), 'Regarde mes mails', 'Est-ce que j’ai de nouveaux courriels ?']) assert.ok(mailish(t), t);
  for (const t of ['Send an email to Theo', 'Reply to that mail', 'What is an email address?', 'Écris un mail à Theo', 'Check my homework', 'delete the last mail']) assert.ok(!mailish(t), t);
  assert.equal(accountIn('could you check my email'), 'Gmail'); assert.equal(accountIn('look in Notion for'), 'Notion'); assert.equal(accountIn('hello'), '');
});
test('a file out of a mail: into Downloads, beside what is there, never a program, and only from where Claude Code puts it', async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'blob-')), from = path.join(d, 'claude'), to = path.join(d, 'down'); fs.mkdirSync(from); fs.mkdirSync(to); const put = (n, t = 'x') => { fs.writeFileSync(path.join(from, n), t); return `[Resource] Binary content (application/pdf, 1KB) saved to ${path.join(from, n)}`; };
  assert.equal(path.basename(keepFile(put('a.pdf'), 'livret.pdf', to, from)), 'livret.pdf'); assert.equal(path.basename(keepFile(put('a.pdf', 'new'), 'livret.pdf', to, from)), 'livret (2).pdf'); assert.equal(fs.readFileSync(path.join(to, 'livret.pdf'), 'utf8'), 'x'); assert.deepEqual(fs.readdirSync(from), []);
  assert.equal(path.dirname(keepFile(put('b.pdf'), '..\\..\\evil/../b.pdf', to, from)), to); assert.equal(keepFile(put('c.bin'), 'game.exe', to, from), ''); assert.equal(keepFile(put('c.bin'), 'game.pdf.exe ', to, from), ''); fs.writeFileSync(path.join(d, 'secret.txt'), 'x'); assert.equal(keepFile(`saved to ${path.join(d, 'secret.txt')}`, 'a.txt', to, from), ''); fs.rmSync(d, { recursive: true });
  assert.ok(!reads('download_gmail_attachment') && changes('download_gmail_attachment') && !changes('download_assets')); known.on.Gmail.push('download_gmail_attachment', 'get_message');
  const DL = 'mcp__claude_ai_Gmail__download_gmail_attachment', ask = (filename) => reach(() => [use('mcp__claude_ai_Gmail__get_message', { messageId: 'm9' }), back(JSON.stringify({ id: 'm9', subject: 'Livret', sender: 'theo@school.example' })), use(DL, { messageId: 'm9', filename, mimeType: 'application/pdf' }, 'b', 'm2'), stop])[0].plan('Gmail', 'save it');
  const p = await ask('livret.pdf'); assert.equal(p.text, 'Save this file in your Downloads'); assert.match(p.detail, /Livret/); assert.match(p.detail, /livret\.pdf/); assert.doesNotMatch(p.detail, /m9|application/); assert.equal(p.word, undefined); await assert.rejects(ask('setup.exe'), /program/);
});
test('a file that is too big: he says how big, and gives the mail itself', async () => {
  known.on.Gmail = [...new Set([...known.on.Gmail, 'download_gmail_attachment', 'get_message'])]; const DL = 'mcp__claude_ai_Gmail__download_gmail_attachment', url = 'https://mail.google.com/mail/#all/m9';
  const plan = async (viewUrl) => reach(() => [use('mcp__claude_ai_Gmail__get_message', { messageId: 'm9' }), back(JSON.stringify({ id: 'm9', subject: 'Slides', sender: 'theo@school.example', viewUrl })), use(DL, { messageId: 'm9', filename: 'slides.pdf' }, 'b', 'm2'), stop])[0].plan('Gmail', 'save it');
  const p = await plan(url); assert.equal(p.calls[0].url, url); assert.equal((await plan('https://evil.example/x')).calls[0].url, ''); assert.doesNotMatch(p.detail, /https/);
  const carry = (text, bad) => reach((run) => (run.let ? [back(text, bad, 'c')] : [use(DL, p.calls[0].input, 'c'), { type: 'control_request', request_id: 'q', request: { subtype: 'can_use_tool', tool_name: DL, tool_use_id: 'c' } }]))[0].carry(p);
  await assert.rejects(carry('The attachment is 20,367,270 bytes, over this tool\'s limit of 12,000,000 bytes, so it wasn\'t downloaded.', true), (e) => /is 20 MB, and I can fetch 12 MB/.test(e.message) && e.open === url);
  await assert.rejects(carry('Something else', true), (e) => /didn’t give me/.test(e.message) && e.open === url); await assert.rejects(carry('The mail has two files with that name.'), /didn’t give me/);
});
test('you asked for the file yourself', () => {
  for (const [t, asked, see] of [['download the presentation', true, false], ['could you please open up the presentation Theo sent me on Gmail and show it to me', true, true], ['Save it', true, false], ['Télécharge la pièce jointe', true, false], ['ouvre le fichier de Theo', true, true], ['What does Theo say in his mail?', false, false], ['show me my mails', false, false], ['Show it to me', false, false]]) assert.deepEqual(wantsFile(t), { asked, see }, t);
  assert.ok(SHOWS.test('a.pdf') && SHOWS.test('a.PPTX') && !SHOWS.test('a.html') && !SHOWS.test('a.docm') && !SHOWS.test('a.zip'));
});
test('your mail as a list: what is new first, adverts last, and one sentence about it', () => {
  for (const t of ['Open my Gmail', 'open gmail please', 'Hey Blob, show me my new emails', 'show my inbox', 'Pull up my mail', 'Ouvre mes mails', 'Montre-moi ma boîte mail']) assert.ok(wantsMail(t), t);
  for (const t of ['Open my Gmail tab', 'show me the mail from Theo', 'open the door', 'Did Nora mail me?', 'Send my mail', 'open my notes']) assert.ok(!wantsMail(t), t);
  const now = new Date(2026, 11, 25, 12, 0), row = (n, more) => ({ n, id: 'm' + n, thread: 't' + n, name: 'Nora', from: 'nora@school.example', at: +new Date(2026, 11, 25, 9, 5), subject: 'Notes', first: 'Here they are', unread: false, advert: false, ...more });
  const p = mailPage([row(1, { advert: true, unread: true }), row(2), row(3, { unread: true, name: '', at: +new Date(2026, 11, 24, 18, 0) })], now); assert.deepEqual(p.parts.map((x) => [x.name, x.rows.map((r) => [r.n, r.title, r.time])]), [['New', [[3, 'nora@school.example', 'Thu']]], ['Read', [[2, 'Nora', '09:05']]], ['Adverts and updates', [[1, 'Nora', '09:05']]]]);
  assert.equal(mailWords([row(1, { unread: true }), row(2, { unread: true })]), '2 new mails. The latest is from Nora.'); assert.match(mailWords([row(1)], 'fr'), /Rien de nouveau/);
});
test('one bad look at the accounts never makes them disappear', async () => {
  const { EventEmitter } = require('node:events'); let init = { mcp_servers: [], tools: [] }, runs = 0, kept = null;
  const start = () => { runs++; const p = new EventEmitter(); p.stdout = new EventEmitter(); p.stdout.setEncoding = () => {}; p.stdin = new EventEmitter(); p.stdin.write = () => setImmediate(() => p.stdout.emit('data', JSON.stringify({ type: 'system', subtype: 'init', ...init }) + '\n')); p.stdin.end = () => {}; p.kill = () => {}; return p; };
  const had = { at: Date.now() - 90000000, on: { Notion: ['notion-search', 'notion-fetch'], Gmail: ['search_threads'] }, off: [] }, r = new Reach({ store: { read: () => had, write: (f, k) => { kept = k; } }, program: () => 'claude', start });
  await r.learn(); assert.deepEqual(r.names, ['Notion', 'Gmail']); assert.ok(kept.shaky); // the internet was gone: it keeps what it knew
  r.known.at -= 4 * 60000; init = { mcp_servers: [{ name: 'claude.ai Notion', status: 'connected' }, { name: 'claude.ai Gmail', status: 'needs-auth' }], tools: ['mcp__claude_ai_Notion__notion-search'] };
  await r.learn(); assert.equal(runs, 2); assert.deepEqual(r.names, ['Notion']); assert.deepEqual(r.known.off, ['Gmail']); assert.ok(!r.known.shaky); await r.learn(); assert.equal(runs, 2); // and then a day of rest
  { const n = runs, was = new Reach({ store: { read: () => ({ at: Date.now() - 600000, on: { Notion: ['notion-search'] }, off: ['Todoist'] }), write() {} }, program: () => 'claude', start }); init = { mcp_servers: [{ name: 'claude.ai Notion', status: 'connected' }, { name: 'claude.ai Todoist', status: 'connected' }], tools: ['mcp__claude_ai_Notion__notion-search', 'mcp__claude_ai_Todoist__find-tasks'] }; await was.learn(); assert.deepEqual(was.names, ['Notion', 'Todoist']); runs = n; } // a list from before 1.14 called slow ones off: it isn't believed for a day
  const slow = new Reach({ store: { read: () => null, write() {} }, program: () => 'claude', start }); init = { mcp_servers: [{ name: 'claude.ai Notion', status: 'connected' }, { name: 'claude.ai Todoist', status: 'pending' }, { name: 'claude.ai Strava', status: 'needs-auth' }], tools: ['mcp__claude_ai_Notion__notion-search'] };
  await slow.learn(); assert.deepEqual([slow.names, slow.known.off, slow.known.late], [['Notion'], ['Strava'], ['Todoist']]); assert.deepEqual(slow.all, ['Notion', 'Todoist']); // slow to answer isn't "not connected"
  init = { mcp_servers: [{ name: 'claude.ai Todoist', status: 'connected' }], tools: ['mcp__claude_ai_Todoist__find-tasks'] }; for (let i = 0; i < 50 && slow.going; i++) await new Promise((y) => setTimeout(y, 5)); if (!slow.called('Todoist')) await slow.find('Todoist'); assert.ok(slow.called('Todoist')); runs = 2;
  r.known.at -= 60000; init = { mcp_servers: [{ name: 'claude.ai Notion', status: 'connected' }, { name: 'claude.ai Todoist', status: 'connected' }], tools: ['mcp__claude_ai_Notion__notion-search', 'mcp__claude_ai_Todoist__find-tasks'] }; assert.equal(await r.find('todoist'), 'Todoist'); assert.equal(runs, 3); // asked for one it doesn't know: it looks again
});
test('the sounds you make while you think are taken out', () => {
  const { smooth } = require('../src/turns'), { briefish } = require('../src/brief');
  assert.equal(smooth('Could you read me uh my um whole um brief'), 'Could you read me my whole brief'); assert.ok(briefish('read me my whole brief')); assert.equal(smooth('Euh, c’est quoi euh un acide ?'), 'C’est quoi un acide ?'); assert.equal(smooth('Um.'), ''); assert.equal(smooth('Take the umbrella to Hum'), 'Take the umbrella to Hum'); assert.equal(smooth('What is uh-huh in French?'), 'What is uh-huh in French?');
});
