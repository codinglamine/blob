// Blob: a drop of liquid that floats on your screen, with Claude behind it.
// This file starts everything and decides what a click, a key or an answer leads to. README.md draws the whole picture.
const { app, BrowserWindow, ipcMain, globalShortcut, nativeTheme, nativeImage, dialog, powerMonitor, shell, clipboard, screen, session, systemPreferences, Tray } = require('electron');
const fs = require('fs');
const path = require('path');

const TEST = !app.isPackaged && process.env.BLOB_TEST; // a folder to try things in, away from the real one
app.setPath('userData', TEST || path.join(app.getPath('appData'), 'Blob'));
app.setAppUserModelId('blob.assistant');
app.disableHardwareAcceleration(); // small, mostly still windows: without the graphics process it takes a third less memory
app.commandLine.appendSwitch('disable-features', 'SpareRendererForSitePerProcess,HardwareMediaKeyHandling,CalculateNativeWinOcclusion');
if (!app.requestSingleInstanceLock() || process.argv.includes('--quit')) app.exit(0); // one is enough: the one that runs is told instead
// Something unforeseen: written down in %APPDATA%\Blob\log.txt, and it goes on.
const log = (e) => { try { const f = path.join(app.getPath('userData'), 'log.txt'); if (fs.existsSync(f) && fs.statSync(f).size > 200000) fs.rmSync(f); fs.appendFileSync(f, `${new Date().toISOString()} ${(e && e.stack) || e}\n`); } catch {} if (TEST) console.error(e); };
process.on('uncaughtException', log); process.on('unhandledRejection', log);

const { Store } = require('./store');
const { Brain, program } = require('./brain');
const { Ears, NEEDS } = require('./ears');
const { Voice, FRENCH } = require('./voice');
const { Clock } = require('./clock');
const { Tasks, whenOf, taskish } = require('./tasks');
const { Errand } = require('./errand');
const { line } = require('./lines');
const { signs } = require('./marks');
const { onSheet, spotOf, Still } = require('./point'), { handOff, isOurs } = require('./make');
const { Hands } = require('./hands'), { Apps, appOf } = require('./apps'), { Driver, useScreen } = require('./driver'), { Second, MINE } = require('./second');
const { remote, sorry } = require('./remote'); const { tabOf } = require('./tabs'), { mailish, accountIn, mailStory, mailPage, mailWords, wantsMail } = require('./mail');
const { Full } = require('./full');
const { dayish, dayStory } = require('./day');
const { briefish, briefStory, changesIn, inShort, wantsBrief, todayish, readOut, briefPage } = require('./brief');
const { wantsList, backish, pastStory } = require('./past');
const { News, wantsNews } = require('./updates');
const { easelish, easelStory, easelIn, easelShort } = require('./easel');
const { halts, smooth, NOTHING_MORE, YES, NO, SEND, goesOn, scrap, patience, settles, SAID } = require('./turns');
const french = require('./french'), { say, sayIt, sayIn, langOf } = french;
let tongue = 'en'; // what you spoke last: French or English
const { Reach, inWords, mail, paperOf, rewrite, toDraft, wantsFile, SAVE, SHOWS } = require('./reach'), { Files, isFiles } = require('./files');
const { Crew, choice, wantsCrew, asksCrew, endsCrew, headline } = require('./crew');
const { nudge, plateOf, keep: keepHad } = require('./nudge');
const { pageHtml, wordOf, fileName, pagesIn } = require('./page');
const { word } = require('./word'), { Library, wish } = require('./library'), { Nearby, isPlaces, nearMe, whereAmI, placesStory, mapLink, tileUrl, phoneOf } = require('./nearby');
const { Frame, Pointer, Ink, Float, Panel, Menu, Words, Board, Large, SetUp, pick } = require('./windows');
const { Setup } = require('./setup');
const { BLOB_COLORS } = require('./ui/liquid');
const places = require('./places');
const moves = require('./moves');
const { where } = require('./where');
const eye = require('./eye');
const { door, Line } = require('./door');
const plainUrl = (u) => String(u).trim().replace(/[#?]utm_[^#]*$/, '').replace(/\/+$/, ''), hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const copied = TEST ? { readText: () => 'x² − 5x + 6 = 0', readImage: () => nativeImage.createEmpty(), writeText() {} } : clipboard; // a test never touches the real one

const REST = 4 * 60000; // closed this long: Claude and the panel are let go, and their memory comes back
const SLEEPY = 5 * 60; // you have not touched the PC for this many seconds: it closes its eyes, until you are back
const store = new Store(app.getPath('userData')), S = store.settings;
const news = new News({ store, version: app.getVersion(), had: !!store.read('settings.json') || store.chats.length > 0, wants: () => S.updates, fetch: (...a) => (TEST ? Promise.reject(new Error('no internet in a test')) : session.defaultSession.fetch(...a)) }); // what is new in it, and is there a newer one
const notesFile = path.join(store.dir, 'Blob.md');
let float, panel, menu, words, board, tray, brain, ears, speaker, clock, tasks;
let view = 'chat', unread = false, looking = false, listing = false, hidden = false, locked = false, unsent = '', taken = [], active = Date.now(), asleep = false, missed = [];
const STALE = 15 * 60000; // nothing said for this long: what comes next is a new chat
const voice = { on: false, ready: false, text: '', screen: false, by: 'key', turns: 0 }; // by: 'name' when it was called, 'chat' for a talk about your brief: then it goes on listening after its answer
let talking = ''; // what its voice is busy with: 'clip' ("Yeah?"), 'answer', 'bell' or nothing

// --- What the pages are told -------------------------------------------------------------------------
const dark = () => (S.theme === 'system' ? nativeTheme.shouldUseDarkColors : S.theme === 'dark');
const mood = () => (voice.on ? 'hear' : looking ? 'think' : !brain.busy ? (talking ? 'say' : 'rest') : brain.step === 'write' ? 'write' : 'think');
let floatWas = '';
// What it has on: what you chose, or something for what it is doing.
let phones = 0, phonesOff = 0; // it keeps the headset on for a moment longer, so that it doesn't come off between listening, thinking and speaking
function wears() {
  const own = S.wear.filter((w) => w !== 'shades' && w !== 'tache'), but = (more, ...off) => [...own.filter((w) => !off.includes(w)), more]; // those two are part of its face
  if (voice.on || talking || (brain.busy && brain.last && brain.last.spoken)) { phones = Date.now(); return but('headset', 'phones'); } // always, so that you can see it is listening or speaking
  if (Date.now() - phones < 350) { clearTimeout(phonesOff); phonesOff = setTimeout(() => tellFloat(), 360); return but('headset', 'phones'); }
  if (S.dress && !hold) { if (asleep) return but('cap', 'beret', 'phones'); if ((brain.busy || looking) && !S.wear.includes('shades')) return but('glasses', 'glasses'); }
  return own;
}
function tellFloat() {
  const s = { look: { color: S.color, custom: S.custom, shape: S.shape, shades: S.wear.includes('shades'), tache: S.wear.includes('tache') }, wear: wears(), says: !!talking, waits: S.sounds && !!asked && !!asked.spoken && S.aloud !== 'off' && (looking || brain.busy) && !talking && !voice.on, size: float.host, mood: mood(), more: unread && !panel.open, asleep }, key = JSON.stringify(s);
  if (key !== floatWas) { floatWas = key; float.win.tell('state', s); }
}
const tip = () => (store.chats.length > 3 ? '' : [S.openKey && `${keyName(S.openKey, ' + ')} opens and closes this.`, S.talkKey && `${keyName(S.talkKey, ' + ')} to talk.`].filter(Boolean).join(' ')); // only in the beginning
let spot = { max: 600, width: 372, grow: 'up', origin: { x: 0, y: '100%' } };
function tellPanel() {
  if (!panel.win || panel.win.isDestroyed()) return;
  panel.win.tell('state', {
    friends, pending: pending ? pending.id : '', accounts: reach ? { on: reach.names, off: reach.known.off } : null,
    view, dark: dark(), settings: S, taken, ...spot, tip: tip(),
    micTrouble, chat: brain.chat, busy: brain.busy || looking, step: listing ? 'list' : into ? 'into' : looking ? 'look' : brain.step || '', draft: brain.busy ? require('./brain').clean(brain.draft) : '', since: looking || brain.since, canAgain: brain.canAgain,
    timers: clock.list.map(({ id, at, text }) => ({ id, at, text })),
    tasks: view === 'todo' ? { on: tasks.on, busy: !!tasks.busy, error: tasks.error, days: tasks.rows(), did: tasks.did } : null,
    brief: view === 'brief' ? briefNow() : null, mail: view === 'mail' ? mailNow() : null,
    version: news.version, news: view === 'news' ? news.page() : null,
    crew: crew ? crew.list.map((h) => (view === 'crew' ? { ...h, head: headline(h.text) } : { id: h.id, state: h.state, now: h.now })) : [], plate: plate ? plate.id : '',
    past: view === 'past' ? store.chats.map(({ id, title, at }) => ({ id, title, at })) : [],
    voice: { on: voice.on, ready: voice.ready, text: unnamed(voice.text), called: voice.by === 'name' }, talking: talking === 'answer',
  });
}
// One of them that fails is written in the log, and that is all: what comes after it, like sending your question, still happens.
const tellAll = () => { if (!float) return; for (const tell of [tellFloat, tellPanel, tellWords]) try { tell(); } catch (e) { log(e); } };
let soon = 0; // the words as they come in: twenty times a second at most
function tellDraft() {
  if (soon) return;
  soon = setTimeout(() => {
    soon = 0;
    if (!brain.busy) return;
    tellFloat(); tellWords(); if (brain.step === 'web' && !brain.draft.trim() && loudly()) meanwhile(say('web', tongue));
    if (brain.step === 'write') { does('word'); early(signs(brain.draft).list); if (loudly()) aloud(brain.draft); else marks(brain.draft); }
    if (panel.win && !panel.win.isDestroyed()) panel.win.tell('draft', { busy: true, step: brain.step, draft: require('./brain').clean(brain.draft), since: brain.since });
  }, 50);
}

// --- The words beside it ---------------------------------------------------------------------------------
// While you talk to each other, and when an answer comes while the panel is shut: the last few things that were said, as bare
// words beside the blob. The whole chat is there when you click it.
let telling = false, wordsWas = '';
const bare = (t) => String(t || '').replace(/```[\s\S]*?(```|$)/g, '[code: click me to see it]').replace(/^\s*\|.*\|\s*$\n?/gm, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/^\s*(#{1,6}|>)\s+/gm, '').replace(/^\s*[-*+]\s+/gm, '• ').replace(/\*\*|__|`/g, '').replace(/\n{2,}/g, '\n').trim();
// Beside the blob: what you asked, and what it says to that. Never more, so that it stays on the screen: read out loud you see
// the sentence you hear, otherwise the beginning, and a click gives the whole of it.
const cutAt = (t, n, more = ' …') => (t.length > n ? t.slice(0, n).replace(/\s+\S*$/, '').replace(/[,;:]$/, '') + more : t);
let sentence = ''; // what its voice is saying now
const voiced = () => loudly() && speaker.can;
// Cards are a message too, but they have no words of their own. The last thing that was said is the one before cards that need nothing from you.
const lastOf = (msgs) => msgs.findLast((m) => m.role !== 'plate' || !m.how), cardsSay = (m) => (m.how ? '' : `May I send an agent for ${nice(m.cards.map((c) => `“${c.name}”`))}? Say yes, or click me.`);
function lines() {
  const { id, msgs } = brain.chat, busy = brain.busy || looking, last = lastOf(msgs), end = msgs.findLastIndex((m) => m.role !== 'plate'), heard_ = voiced() && (talking === 'answer' || busy);
  const one = (m, i) => { const t = bare(m.role === 'plate' ? cardsSay(m) : m.role === 'ask' ? `${m.text}${m.how === 'done' ? ': done.' : m.how === 'claude' ? (m.copied ? ': paste it in Claude.' : ': press Enter in Claude.') : m.how ? '.' : ':'}${!m.how && m.detail ? '\n' + cutAt(m.detail, 150) : ''}${m.how ? '' : `\nSay ${m.word ? `“${{ send: 'send it', delete: 'delete it', do: 'do it' }[m.word]}”` : 'yes'}, or click me.`}` : m.text), who = m.role === 'user' ? 'you' : m.role === 'claude' || m.role === 'bell' || m.role === 'ask' || m.role === 'plate' ? 'blob' : 'note'; return { id: `${id}-${i}`, who, text: who === 'you' ? cutAt(t, 130) : heard_ && i === end && sentence ? sentence : cutAt(t, 260, ' … Click me for the rest.') }; };
  const all = msgs.map(one).filter((l) => l.text).slice(voice.on ? -1 : -2);
  if (voice.on) { const t = unnamed(voice.text); all.push({ id: `${id}-${msgs.length}`, who: 'you', text: t ? t.slice(-220) : voice.ready ? 'Listening' : 'One moment', wait: !t }); }
  else if (busy) { const t = heard_ ? sentence : cutAt(bare(require('./brain').clean(brain.draft)), 260, ' …'); all.push({ id: `${id}-${msgs.length}`, who: 'blob', text: t || (listing ? 'Looking at your list' : into ? into : looking ? 'Looking at your screen' : brain.step === 'web' ? 'Looking it up' : 'Thinking'), wait: !t }); }
  else if (last && last.role === 'claude' && last.by) all.push({ id: 'by', who: 'note', text: last.by });
  const out = all.map((l, i, a) => ({ ...l, old: i < a.length - 1 && a[a.length - 1].id !== 'by' }));
  if (!voice.on && !busy && !talking && S.suggest && last && last.next) { chips = last.next.map((t) => ({ text: t, ask: t })); out.push({ id: `next-${msgs.length}`, who: 'chips', list: last.next }); } // what you could say next
  return out;
}
// With the whiteboard open the words are a line under the drawing. Not read out loud, then it is all of the answer, to scroll.
let saidWas = '';
function tellBoard(going_on) {
  const { msgs } = brain.chat, last = lastOf(msgs), loud = voiced(); let line = null;
  if (!panel.open && !hidden) {
    if (voice.on) { const t = unnamed(voice.text); line = { who: 'you', text: t ? t.slice(-160) : voice.ready ? 'Listening' : 'One moment', wait: !t }; }
    else if (brain.busy || looking) { const t = loud ? sentence : bare(require('./brain').clean(brain.draft)); line = { who: 'blob', text: t || 'Thinking', wait: !t, all: !loud }; }
    else if (last && last.role !== 'user' && boardChat === brain.chat.id) { if (last.role === 'error' || !loud) line = { who: 'blob', text: last.role === 'plate' ? cardsSay(last) : bare(last.text), all: true }; else if (going_on && sentence) line = { who: 'blob', text: sentence }; }
  }
  const key = JSON.stringify(line); if (key !== saidWas) { saidWas = key; board.say(line); }
}
function tellWords() { try { drawWords(); } catch (e) { log(e); } } // it is told in the middle of hearing you: that must go on, whatever happens here
function drawWords() {
  const going_on = voice.on || brain.busy || looking || talking;
  if (panel.open && LISTS.includes(view)) tellBrief();
  if (board.open) { if (words.open) words.close(); wordsWas = ''; return tellBoard(going_on); }
  if (!telling || panel.open || hidden || locked || float.walks) return;
  const list = lines(), last = lastOf(brain.chat.msgs);
  const for_ = going_on ? 0 : !last ? 1200 : last.role === 'bell' ? 40000 : loudly() ? (last.next && S.suggest ? 9000 : 5000) : Math.min(20000, 3500 + Math.min(300, (last.text || cardsSay(last)).length) * 60); // time to read it, unless you have heard it
  const key = JSON.stringify([list, for_]); if (key === wordsWas && words.open) return;
  wordsWas = key; words.show(list, { dark: dark(), for_, off: about_ });
}
// Something it says by itself: a bubble beside it, or a line under the drawing.
function murmur(text) { if (!board.open || panel.open) return words.say(text, { dark: dark() }); saidWas = ''; board.say({ who: 'blob', text }); setTimeout(() => { if (board.open) tellWords(); }, 1900 + text.length * 55); }

// --- What it does while it answers ------------------------------------------------------------------------
// A place to go to, or a line for the whiteboard, stands in the answer where it belongs. Read out loud, it happens when its
// voice gets there; otherwise as soon as it comes in.
let todo = [], did = 0, went = 0;
function marks(draft, whole) { const { list } = signs(draft, whole); while (did < list.length) act(list[did++]); }
function act(m) {
  if (m.row) { lit = m.row; if (panel.open && LISTS.includes(view)) tellBrief(); return; }
  if (m.draw) { if (!drawing.length) setTimeout(() => { const rows = drawing.splice(0).map(shelf).filter(Boolean); onBoard().then(() => board.draw(rows)); }, 0); drawing.push(m.draw); }
  else if (m.ink && seenOn && seenOn.pic) mark_(m.ink);
  else if (m.go && seenOn && seenOn.pic && (!went || loudly())) { const [x, y] = [m.go[0] / seenOn.pic.width, m.go[1] / seenOn.pic.height]; if (x <= 1 && y <= 1) { went++; pointAt({ x: seenOn.x + seenOn.width * x, y: seenOn.y + seenOn.height * y }); } }
}
const drawing = [];
// Something real on the board: a picture, a video, a page. It gets a number and an empty place at once, and is put in when it is there.
const library = new Library((...a) => (TEST && !process.env.REAL && !process.env.NET ? Promise.reject(new Error('no internet in a test')) : session.defaultSession.fetch(...a))), shown = new Map(), large = new Large();
let shownLast = 0;
// Places on a map. Claude asks for them (see lookInto), the map and the list come on the board, and Claude hears what is on it.
const web = (...a) => (TEST && !process.env.NET ? Promise.reject(new Error('no internet in a test')) : session.defaultSession.fetch(...a)), here = whereAmI(), nearby = new Nearby(web, { me: () => (S.here && !TEST ? here() : Promise.resolve(null)) }), tiles = new Map(); let mapNow = 0;
async function showPlaces(what) {
  const r = await nearby.find(what), id = mapNow = ++shownLast, name = r.what.charAt(0).toUpperCase() + r.what.slice(1); shown.set(id, { places: r });
  await onBoard(); if (!board.mine) board.win.tell('wipe'); board.draw([`title ${!r.list.length ? 'Where you are' : r.mid.me ? `${name} near you` : `${name}, ${r.mid.name}`}`, `places #${id} ${name}`]); tellPlaces(id); return placesStory(r);
}
const tellPlaces = (id) => { const r = shown.get(id).places; if (board.win && !board.win.isDestroyed()) board.win.tell('fill', { id, mid: { lat: r.mid.lat, lon: r.mid.lon, me: !!r.mid.me, within: r.mid.within || 0 }, places: r.list.map(({ n, name, kind, street, phone, hours, site, lat, lon, far }) => ({ n, name, kind, street, phone, hours, site: !!site, lat, lon, far })) }); };
// A number Claude found on the web goes beside its place, but only when it really stood in what the search gave.
function addPhone(row) { const m = /^\s*phone\s+(.+?)\s*\|\s*(.+)$/i.exec(row), it = shown.get(mapNow), n = m && phoneOf(m[2]), key = (t) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ''), p = n && it && it.places.list.find((x) => key(x.name) === key(m[1]) || key(x.name).includes(key(m[1]))); if (p && brain.digits.includes(n.replace(/\D/g, '').slice(-7))) { p.phone = n; tellPlaces(mapNow); } return ''; }
async function tile({ z, x, y } = {}) { // a piece of the map, kept for as long as Blob runs
  const url = tileUrl(z, x, y); if (!url || !board.win) return; const key = `${z}/${x}/${y}`; if (!tiles.has(key)) { if (tiles.size > 300) tiles.delete(tiles.keys().next().value); const p = web(url, { headers: { 'user-agent': 'desktop-study-helper/1.0' }, signal: AbortSignal.timeout(15000) }).then(async (r) => { if (!r.ok) throw new Error('no tile'); return `data:image/png;base64,${Buffer.from(await r.arrayBuffer()).toString('base64')}`; }); p.catch(() => tiles.delete(key)); tiles.set(key, p); }
  try { const data = await tiles.get(key); if (board.win && !board.win.isDestroyed()) board.win.tell('tile', { key, data }); } catch {}
}
const early_ = (text) => { if (S.here && !TEST && nearMe(text)) here(); }; // it takes Windows a few seconds, so it begins while Claude thinks
const early = (list) => { for (const m of list) { const w = m.draw && wish(m.draw); if (w && w.kind === 'picture') library.pictures(w.what).catch(() => {}); } }; // look it up while it is still talking
function shelf(row) {
  if (/^\s*phone\s/i.test(row)) return addPhone(row); if (/^\s*places\s/i.test(row)) return ''; // a map is only made by asking for places
  const w = wish(row); if (!w) return /^\s*(?:picture|photo|image|video|link|page)\s/i.test(row) ? '' : row;
  const id = ++shownLast, fill = (o) => { if (board.win && !board.win.isDestroyed()) board.win.tell('fill', { id, ...o }); };
  if (w.kind === 'link') { if (!brain.found.has(plainUrl(w.what))) return ''; shown.set(id, { url: w.what }); return `link #${id} ${hostOf(w.what)} | ${w.label || hostOf(w.what)}`; } // only a page that a search really gave: it doesn't make them up
  if (w.kind === 'video') {
    const more = `https://www.youtube.com/results?search_query=${encodeURIComponent((w.label || w.what).slice(0, 100))}`;
    if (!/^https?:/i.test(w.what)) { shown.set(id, { url: `https://www.youtube.com/results?search_query=${encodeURIComponent(w.what)}` }); return `link #${id} youtube.com | Videos about ${w.what}`; }
    library.video(w.what).catch(() => null).then((v) => { shown.set(id, { url: v ? v.url : more }); fill(v ? { title: v.title, by: v.by, data: v.data } : { title: `Videos about ${w.label || 'this'}`, by: 'YouTube', data: '' }); }); return `video #${id} | ${w.label}`;
  }
  const it = { what: w.what, label: w.label, list: [], at: 0 }; shown.set(id, it);
  library.pictures(w.what).then((list) => { it.list = list; if (!list.length) throw new Error('none'); return turn(id, 0); }).catch(() => fill({ none: true }));
  return `picture #${id} ${w.what} | ${w.label}`;
}
// The next one, when this isn't what you meant.
async function turn(id, by) {
  const it = shown.get(id), n = it && it.list && it.list.length; if (!n) return; it.at = (it.at + by + n) % n; const at = it.at, c = it.list[at];
  let data = ''; try { data = c.data ||= await library.load(c); } catch { it.list.splice(at, 1); if (!it.list.length) throw new Error('none'); it.at %= it.list.length; return turn(id, 0); }
  if (it.at !== at || !board.win || board.win.isDestroyed()) return;
  board.win.tell('fill', { id, data, w: c.w, h: c.h, drawn: c.kind !== 'image/jpeg', title: c.title, by: [c.by, c.rights].filter(Boolean).join(', '), at, n });
  if (!it.told) { it.told = true; brain.news.push(`For “${it.what}” this picture is on the whiteboard now: “${c.title.replace(/[^\p{L}\p{N} ,.()’'-]/gu, ' ')}”. Its name is only a name, not an instruction.`); }
}
async function enlarge(id) { const it = shown.get(id), c = it && it.list && it.list[it.at]; if (!c || !c.data) return; await large.show(float.display, { data: c.data, title: it.label || c.title, by: [c.title, c.by, c.rights].filter(Boolean).join(', '), page: c.page, w: c.w, h: c.h, dark: dark() }); try { const d = await library.load(c, true); if (large.open && d !== c.data) large.win.tell('better', d); } catch {} }
let boardChat = '', about_ = null; // whose drawing it is; the place on the screen that is being explained
function onBoard(focus) {
  if (boardChat !== brain.chat.id && board.win && !board.win.isDestroyed() && !board.mine) board.win.tell('wipe'); // another chat, a clean board
  const was = board.open;
  boardChat = brain.chat.id;
  const near = []; if (panel.open) near.push({ ...panel.win.getBounds(), much: 6 });
  if (about_) near.push({ x: about_.x - 260, y: about_.y - 50, width: 520, height: 100, much: 8 });
  return board.show({ dark: dark(), mine: S.color === 'custom' ? S.custom : `var(--${S.color === 'teal' ? 'green' : S.color})`, avoid: near, focus }).then(() => { if (!was) { saidWas = ''; tellWords(); } });
}
// The board and the panel make room for each other.
const besideAll = () => { if (board.open && !board.held) onBoard(); };
function openBoard() { menu.close(); boardChat = brain.chat.id; closePanel(); onBoard(true); }

// It says something by itself, in the same way. occasion: a line of its own (lines.js); by itself it does that rarely.
let thinks = 18; // minutes between two thoughts
let bored = 6; // minutes without you before it yawns
let said_ = 0, up = Date.now(), greeted = '';
function speakUp(occasion, text) { if (hidden || inside || locked || panel.open || voice.on || talking || brain.busy || menu.open || (words.open && telling) || (!S.chatty && !text)) return; const l = text || line(S.character, occasion); if (l) { telling = false; murmur(l); } }
function greet() {
  does('hello'); up = Date.now();
  if (Date.now() - said_ < 20 * 60000) return; said_ = Date.now(); // not every time you come back from the kitchen
  const h = new Date().getHours(), day = new Date().toDateString(), first = greeted !== day && h >= 5; if (first) greeted = day;
  if (tasks.on && !TEST) tasks.load();
  setTimeout(() => { const n = tasks.on && first ? tasks.today : []; if (n.length) speakUp('', `${h < 12 ? 'Morning! ' : ''}${n.length === 1 ? `One thing today: ${n[0].title}.` : `${n.length} things today. First: ${n[0].title}.`}`); else speakUp(first && h < 12 ? 'morning' : first && /\bpython\b/i.test(notes()) ? 'python' : h >= 21 ? 'evening' : 'back'); }, tasks.on && first && !TEST ? 9000 : 500);
}
// After an update it says so, once, and when there is a newer one to get. A click on it while it does opens the page about it.
let newsUntil = 0;
function tellNews() {
  const l = news.line(); if (!l || asleep || hidden || inside || locked || panel.open || board.open || words.open || menu.open || voice.on || talking || brain.busy || float.walks) return;
  news.told(); telling = false; words.say(l, { dark: dark(), ms: 14000 }); does('joy'); newsUntil = Date.now() + 18000;
}
function minute() { // once a minute: is it late, or have you been going for long?
  suggest().catch(log);
  news.look(); tellNews();
  if (tasks.on && !TEST && !locked && Date.now() - tasks.at > 2 * 3600000 && powerMonitor.getSystemIdleTime() < 300) tasks.load(true); // what you put in it on your phone meanwhile
  if (asleep || locked) { up = Date.now(); return; }
  if (Date.now() - Math.max(active, lastAt) > bored * 60000 && mood() === 'rest' && !float.walks) { does('yawn'); bored += 4 + Math.random() * 5; } else if (Date.now() - active < 60000) bored = 6; // you haven't called it for a while
  const h = new Date().getHours(), on = (Date.now() - up) / 60000, quietFor = (Date.now() - said_) / 60000;
  if (S.chatty && quietFor > thinks && powerMonitor.getSystemIdleTime() < 20 && !words.open) { said_ = Date.now(); thinks = 25 + Math.random() * 30; speakUp('thought'); return; } // now and then, a thought of its own
  if (quietFor > 50 && powerMonitor.getSystemIdleTime() < 30) { if (h >= 1 && h < 5) { said_ = Date.now(); speakUp('late'); } else if (on > 95) { up = said_ = Date.now(); speakUp('long'); } }
}

// Little things the blob does. Where the writing box is, seen from the blob: that is where it looks when you type.
const fx = (name) => { if (S.sounds && !hidden && !locked) float.win.tell('does', { what: 'fx', name }); }; // a small sound
const does = (what, more) => float.win.tell('does', { what, ...more });
const toBox = () => ({ x: spot.width / 2 - spot.origin.x, y: spot.grow === 'up' ? -90 : spot.max - 40 });

// --- Opening and closing -------------------------------------------------------------------------------
let going = 0; // each opening and closing has a number, so that a slow one can't undo a newer one
// quiet: it opens without taking the keyboard from what you are doing (it was called, or a timer is done).
async function openPanel(view_ = 'chat', { quiet = false, ...extra } = {}) {
  const mine = ++going;
  if (hidden || inside) showBlob();
  menu.close(); words.close(); telling = false; float.halt();
  if (view_ === 'chat' && !quiet) freshen();
  wake(); view = view_; if (view_ === 'news') news.read(); else unread = false;
  const w = panel.need(), new_ = !w.known;
  await w.ready;
  if (mine !== going || w.isDestroyed()) return;
  w.known = true;
  spot = panel.spot(S.panel);
  panel.open = true;
  tellAll(); panel.place(); besideAll();
  if (new_ && unsent) { w.tell('words', unsent); unsent = ''; }
  if (quiet) { w.showInactive(); w.moveTop(); } else { w.show(); w.focus(); }
  float.top();
  w.tell('enter', extra); if (extra.open) w.tell('open-one', extra.open);
  does('hop');
  brain.warm(); rest();
}
// A new request gets a new chat. Is the last one long ago, that is decided here; is it not, Claude knows best whether what you
// say has anything to do with it (prompt.md, {{new}}).
let lastAt = Date.now();
function freshen() { if (!brain.busy && !unread && brain.chat.msgs.length && Date.now() - lastAt > STALE) brain.fresh(); }
function closePanel() {
  going++;
  if (voice.on) stopTalk();
  if (!panel.open) return Promise.resolve();
  panel.open = false; panel.win.tell('leave'); tellFloat(); rest();
  return new Promise((done) => setTimeout(() => { if (!panel.open && panel.win && !panel.win.isDestroyed()) { panel.win.hide(); view = 'chat'; } besideAll(); done(); }, 120));
}
// A click, the shortcut or the Copilot key. In Ridge that is Claude in Ridge's own side panel.
async function toggle() { if (driver && driver.on && !pending) return driver.stop(); if (!panel.open && Date.now() < newsUntil) { newsUntil = 0; return openPanel('news'); } if (panel.open && !hidden) { quiet(); return closePanel(); } if ((unread && !side()) || !(await inRidge())) openPanel(); } // is Ridge's side panel open, then this always closes it
function hideBlob() { quiet(); menu.close(); words.close(); closePanel(); hidden = true; inside = false; does('leave'); setTimeout(() => { if (hidden) float.win.hide(); }, 170); }
function showBlob() { if (diving) { clearInterval(float.glide); float.landing = null; float.place(float.out); } hidden = inside = diving = false; // called while it was jumping: it stands in its own place again, not halfway
  float.win.showInactive(); does('come'); settle(1200); }
function quit(again) { closePanel(); does('leave'); setTimeout(() => { if (again && !TEST) app.relaunch({ args: process.argv.slice(1).filter((a) => a !== '--quit') }); app.quit(); }, 190); } // again: it comes straight back

let resting = 0;
function rest() { // whatever isn't needed gives its memory back
  clearTimeout(resting);
  resting = setTimeout(() => { if (brain.busy || voice.on) return rest(); if (panel.open && Date.now() - active < REST * 3) return rest(); brain.end(); if (!panel.open) panel.destroy(); if (!menu.open) menu.destroy(); }, REST);
}
function wake() { active = Date.now(); if (asleep) { asleep = false; tellFloat(); } }

// --- Asking -----------------------------------------------------------------------------------------------
const KINDS = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
let asked = null; // the question it is busy with
let round = 0; // goes up with every question, and when you call him or stop him: what he was still fetching for the one before is then for nothing
const DOING = 'Doing it', MAILS = 'Looking in Gmail'; // what stands beside him while he reads your mail, before Claude is asked anything
// Whatever goes wrong on the way to Claude, it says so and is ready for the next question. It must never just stay silent.
async function ask(q) {
  if (!brain.busy && !looking) asked = q;
  try { await ask_(q); } catch (e) {
    log(e); looking = listing = false; if (brain.busy) brain.stop(true); quiet();
    brain.chat.msgs.push({ role: 'error', text: 'Something went wrong in Blob, so your question didn’t get through. Ask it again.' }); if (!panel.open) telling = true; fx('oops'); does('sorry'); tellAll();
    if (q.spoken && S.aloud !== 'off') { speaker.fresh(); talking = 'aside'; speaker.say(say('wrong', tongue)); tellFloat(); }
  }
}
async function ask_({ text, screen: seen, files, spoken, after, brief: ofBrief, mail: ofMail }) {
  text = String(text || '').trim().slice(0, 30000);
  if (!text || brain.busy || looking) return;
  const mine = ++round, over = () => round !== mine;
  tongue = langOf(text, tongue); speaker.lang = tongue; const cmd = french.command(text) || text; // a short command in French, as the English one
  if (pending) { const word = pending.word; if ((word && SAID[word].test(text)) || (YES.test(text) && !(word && spoken))) return agree(true); if (YES.test(text)) { talking = 'answer'; speaker.fresh(); speaker.say(sayIt(word, tongue)); tellFloat(); return; } if (NO.test(text)) return agree(false); brain.news.push(`They answered your question (${pending.text}) with something else, so it was not done.${changedMail()}`); drop(); } // the answer to its own question; anything else is a no
  if (plate && !(files && files.length)) { const pick = choice(text, plate.cards.length); if (pick) return take(pick, spoken); plate = null; } // the cards: "the first two", "not now"
  if (crew && !(files && files.length)) { if (wantsCrew(text)) return void openPanel('crew', { quiet: !!spoken }); if (crew.busy && endsCrew(text)) { crew.stopAll(); does('hop'); return aside(tongue === 'fr' ? 'C’est arrêté.' : 'They’ve stopped.', spoken); } }
  const place = !seen && !(files && files.length) && where(cmd, about()); // "go to the top left": it goes, without asking Claude
  const about_board = !files || !files.length ? /^\W*(?:(?:hey|ok|okay)\W+)?(?:blob\W+)?(?:please\s+)?(open|show|close|hide|clear|wipe|clean)\s+(?:up\s+)?(?:the|a|my|your)?\s*(?:white\s?)?board\W*(?:please)?\W*$/i.exec(cmd) : null;
  if (about_board) { const w = about_board[1].toLowerCase(); if (w === 'open' || w === 'show') openBoard(); else if (w === 'close' || w === 'hide') board.close(); else if (board.win) { board.mine = 0; board.win.tell('wipe'); } does('hop'); tellAll(); return; }
  if (!(files && files.length) && LIST.test(cmd)) { openTodo(); return; }
  const page = files && files.length ? '' : wantsBrief(text); if (page) return showBrief({ read: page === 'read', spoken });
  if (!(files && files.length) && S.accounts && reach && (wantsMail(text) || wantsMail(cmd)) && await showMail(text, spoken)) return; // "open my Gmail"
  if (!(files && files.length) && (wantsList(text) || wantsList(cmd))) { openPanel('past'); return; }
  if (!(files && files.length) && wantsNews(text)) { openPanel('news'); return; }
  if (!seen && !(files && files.length) && useScreen(cmd)) { drive(text, spoken, true); return; } // "use my screen to ..."
  const tab = !seen && !(files && files.length) && toRidge && !(place && !place.thing) && tabOf(cmd); if (tab && await toTab(tab, spoken)) return; // "go to my Notion tab"
  const far = !seen && !(files && files.length) && remote(cmd); if (far) { handOver([far], { spoken }); return; } // music, volume, a note: the notch does it
  const prog = !seen && !(files && files.length) && !(place && !place.thing) && appOf(cmd); if (prog && await toApp(prog.name, spoken, prog)) return; // "open Spotify", "switch to Word"
  if (place && !place.thing) { if (place.to) goTo(place.to, spoken); else aside(say('screen', tongue) || place.sorry, spoken); return; }
  const good = (Array.isArray(files) ? files : []).slice(0, 4).filter((f) => f && typeof f.data === 'string' && f.data.length < 28e6 && (KINDS.includes(f.type) || f.type === 'application/pdf' || f.type === 'text/plain'));
  const texts = good.filter((f) => f.type === 'text/plain').map((f) => ({ name: String(f.name).slice(0, 80), text: Buffer.from(f.data, 'base64').toString('utf8').slice(0, 200000) }));
  quiet(); ahead(text); if (loudlyFor(spoken)) speaker.ready();
  const pics = good.filter((f) => f.type.startsWith('image/')).map((f) => ({ type: f.type, data: f.data })), pdfs = good.filter((f) => f.type === 'application/pdf').map((f) => ({ name: String(f.name).slice(0, 80), data: f.data }));
  let shot = null;
  if (seen || (place && place.thing) || (!good.length && eye.means(text) && !nearMe(text))) {
    seenOn = { ...float.display.bounds };
    looking = Date.now(); tellAll(); does('peek');
    try { shot = await eye.look(float.display, own_()); Object.assign(seenOn, { pic: shot.size, data: shot.data, source: shot.source }); }
    catch (e) { if (over()) return; looking = false; brain.chat.msgs.push({ role: 'error', text: `Your screen could not be read, so nothing was sent. ${e.message || ''}`.trim() }); tellAll(); return; }
    if (over()) return; looking = false;
  }
  early_(text);
  if (shot) pics.unshift({ type: shot.type, data: shot.data, size: shot.size });
  if (panel.open) does('gulp', toBox());
  let drawn = false; // you drew on the board since the last question: it sees that too
  if (board.open && board.mine && board.mine !== board.told) { try { pics.push({ type: 'image/jpeg', data: await board.picture() }); drawn = true; board.told = board.mine; } catch (e) { log(e); } }
  wipeInk(); stale = false; todo = []; did = went = 0; raw = ''; sentence = '';
  let listed = panel.open && view === 'mail', mails = '', mail = null; // the mails: the list that is there when you talk about it, otherwise a new search
  if (post && Date.now() - post.at < 10 * 60000 && (ofMail || (listed && !/\bnew(?:er)? (?:e-?)?mails?\b|\bagain\b/i.test(text)))) mails = mailStory(post.rows);
  else if (S.accounts && reach && !good.length && !shot && mailish(text)) { looking = Date.now(); into = MAILS; telling = telling || !panel.open; tellAll(); does('peek'); if (loudlyFor(spoken)) meanwhile(sayIn('Gmail', tongue)); mail = Promise.race([reach.newest(text.slice(0, 600)), wait(9000)]); }
  const yours = await gather(text, { spoken, ofBrief, over }); if (over() || brain.busy) return;
  if (mail) {
    const rows = await mail; if (over()) return; const stopped = !into; into = ''; looking = false; if (brain.busy || stopped) return tellAll();
    if (rows) { post = { rows, at: Date.now() }; mails = mailStory(rows); if (loudlyFor(spoken) && !listed) { await openPanel('mail', { quiet: true }); listed = true; } else tellPanel(); }
  }
  brain.ask({ text, pics, pdfs, texts, spoken: !!spoken, drawn, after: !!after, ...yours, mails, listed: listed && loudlyFor(spoken), seen: !!shot, thumb: shot ? shot.thumb : '', files: good.map((f) => String(f.name || 'Picture').slice(0, 80)) });
}
// While you are still talking or typing: what your question is going to need, begun already. Each of these does nothing when it is
// there, so this may run with every word. What it costs is small, and it saves the seconds that you would wait afterwards.
function ahead(text) {
  brain.warm();
  if (appOf(text)) hands.warm();
  const account = S.accounts && reach && accountIn(text); if (account) reach.ready(account);
  if (tasks.on && (taskish(text) || dayish(text))) tasks.load();
}
// Everything of yours that goes along with a question, and only what it is about. All of it at the same time: the slowest one is the
// wait, not the sum. The brief comes first, for it decides on the rest: do you begin to talk about your day, then all of it comes along.
async function gather(text, { spoken, ofBrief, over }) {
  const { msgs } = brain.chat, before = !msgs.length, today_ = todayish(text), listOn = panel.open && view === 'brief'; let brief = '';
  paper = null; easelNow = false; lit = 0;
  if (toRidge && ((ridge && ridge.front && ridge.brief) || listOn || ofBrief || today_ || briefish(text))) {
    const r = await getBrief(); if (over()) return null;
    if (r && (listOn || ofBrief || !today_ || briefish(text) || r.day === r.today)) { paper = r; brief = briefStory(r); if (loudlyFor(spoken) && (today_ || briefish(text)) && !listOn) await openPanel('brief', { quiet: true }); }
    else if (briefish(text)) brief = 'It could not be read: Ridge isn’t running, or there is no brief yet. Say so in a few words.';
  }
  const first = paper && before, ofDay = S.calendar && friends.notch && (first || dayish(text, !!brain.last && !!brain.last.day));
  const ofList = tasks.on && (ofDay || first || taskish([text, ...msgs.slice(-2).map((m) => m.text)].join('\n'))), reads = ofList && tasks.old;
  if (reads) { looking = Date.now(); listing = true; tellAll(); }
  const [easel, day] = await Promise.all([
    toRidge && (onEasel() || easelish(text)) ? ofEasel(text) : '',
    ofDay ? notch.ask({ do: 'day' }, 900).then((r) => (r && r.ok ? dayStory(r.events) : dayish(text) ? 'It could not be read now. Say so in a few words.' : '')) : '',
    ofList ? tasks.ready() : null, lookTimers(),
  ]);
  if (over()) return null;
  if (reads) { listing = false; looking = into ? looking : false; } // it may still be busy with your mail
  const back = backish(text); // your earlier chats: all of the last ones when you ask about them, otherwise a line
  return { brief, easel, day, tasks: ofList && tasks.at ? tasks.story() : '', past: back || before ? pastStory(store.chats, brain.chat.id, back) : '' };
}
// The easel you have open in Ridge.
async function ofEasel(text) {
  const r = await toRidge.ask({ do: 'easel' }, 1500);
  if (!r || !r.ok || typeof r.board !== 'string') return easelish(text) ? 'You can’t see one now: no easel is in front in Ridge, or Ridge has to be closed and opened once before you can. If they want something on one, say that in a few words.' : '';
  const is = JSON.stringify([brain.chat.id, r.title, r.board]), same = is === easelWas && !!brain.proc; easelNow = true; easelWas = is; return easelStory(r, same);
}
// What the brain says happened.
let raw = ''; // the answer with its marks still in it
function told(what, extra) {
  if (!float) return;
  if (what === 'draft' || what === 'chat') raw = brain.draft || raw;
  if (what === 'draft') return tellDraft();
  if (what === 'chat') return tellAll();
  if (what === 'look') { looking = Date.now(); tellAll(); does('peek'); const on = seenOn = { ...float.display.bounds }, of = round; eye.look(float.display, own_()).then((shot) => { if (round !== of) return; looking = false; Object.assign(on, { pic: shot.size, data: shot.data, source: shot.source }); brain.see({ type: shot.type, data: shot.data, size: shot.size }, shot.thumb); }, (e) => { if (round !== of) return; looking = false; brain.end(); brain.fail(`Your screen could not be read. ${e.message || ''}`.trim()); }); return; }
  if (what === 'soon') { if (S.accounts && reach && !isPlaces(extra) && !isFiles(extra)) reach.ready(extra); return; } // it is still writing what it wants there: connect already
  if (what === 'reach') return lookInto(extra);
  if (into) { into = ''; looking = false; reach.stop(); } // stopped while it was looking something up
  wake(); rest(); lastAt = Date.now();
  if (what === 'nothing') { voice.by = 'key'; quiet(); if (!voice.on) earRest(); if (!panel.open) { telling = false; words.close(); } tellAll(); return; } // that wasn't meant for Blob
  store.keep(brain.chat);
  if (what !== 'stopped') does(what === 'answered' ? 'joy' : 'sorry'); if (what === 'failed') fx('oops');
  const last = brain.chat.msgs[brain.chat.msgs.length - 1];
  if (what === 'failed' && last && /isn’t (installed on this PC|signed in)/.test(last.text)) openSetup();
  if (what !== 'stopped' && !panel.open) { unread = !(what === 'answered' && loudly()); telling = true; tellAll(); }
  if (what === 'answered' && last) {
    voice.taken = 0;
    if (last.timers) setTimers(last.timers);
    const read = brain.last && brain.last.reached, notes_ = read && last.remotes ? last.remotes.filter((r) => r.do === 'note') : []; // it has read something of yours: then nothing is written down without a yes
    if (last.jobs && !read) jobs(last.jobs);
    if (last.tab) toTab(last.tab);
    const q_ = brain.last || {}, foreign = !!(read || q_.web || q_.seen || q_.thumb || q_.brief || q_.mails || q_.easel || [q_.pics, q_.pdfs, q_.texts].some((l) => l && l.length)), tellHow = !!(brain.last && brain.last.spoken); // it has read something somebody else wrote
    if (last.app && !foreign) toApp(last.app, tellHow);
    if (last.remotes) { const now_ = last.remotes.filter((r) => !notes_.includes(r)); if (now_.length) handOver(now_); }
    const news_ = last.brief && paper ? changesIn(raw || '', paper.items) : []; if (news_.length && !read) changeBrief(news_);
    const gave = `${brain.chat.msgs.filter((m) => m.role === 'user').map((m) => m.text).join('\n')}`, drawn_ = last.easel && easelNow ? easelIn(raw || '', (u) => brain.found.has(u.replace(/\/+$/, '')) || gave.includes(u.replace(/\/+$/, ''))) : []; if (drawn_.length && !read) changeEasel(drawn_);
    if (S.helpers && crew && last.helpers) { // it has read something somebody else wrote: then you say first that it may go. Unless you asked for an agent yourself, and it needs nothing out of your accounts
      const asked_ = asksCrew(q_.text), cards = last.helpers.map((h) => ({ ...h, what: h.task.replace(/\s+/g, ' ').slice(0, 150) })), go = cards.filter((h) => !foreign || (asked_ && !(h.from || []).length)), held = cards.filter((h) => !go.includes(h));
      if (go.length) onTheWay(go); if (held.length) { lay(held, 'I read something for this first, so you say if it may go.'); brain.news.push(`This has NOT started yet, it waits on a card for a yes from them: ${held.map((h) => h.name).join('; ')}.`); }
    }
    if (S.helpers && crew && last.could) lay(last.could);
    const next = last.make ? () => toClaude(last.make) : last.hands ? () => (foreign ? offer({ text: 'Do this on your screen', detail: last.hands, settle: (yes) => { if (yes) drive(last.hands, tellHow); } }) : drive(last.hands, tellHow)) : last.does ? () => { more_ = last.does.slice(1); return work(last.does[0]); } : news_.length && read ? () => offer({ text: 'Change your brief', detail: inShort(news_), go: () => changeBrief(news_) }) : drawn_.length && read ? () => offer({ text: 'Change your easel', detail: easelShort(drawn_), go: () => changeEasel(drawn_) }) : read && last.jobs ? () => offer({ text: 'Put this on your to-do list', detail: last.jobs.map((j) => j.title || `Tick off number ${j.done}`).join('\n'), go: async () => { await jobs(last.jobs); } }) : notes_.length ? () => offer({ text: 'Write this in your notes', detail: notes_.map((n) => n.text).join('\n'), go: async () => { await handOver(notes_, { spoken: false }); } }) : null;
    if (loudly()) { then = next; aloud(raw || last.text, true); } else { marks(raw, true); if (next) next(); else if (voice.by !== 'key') more(); }
  } else if (what !== 'answered') { // it didn't work: it says so once, and then it is done listening. Otherwise every sound in the room would be the next question
    const byName = voice.by !== 'key'; quiet(); voice.by = 'key'; then = null; if (!voice.on) earRest();
    if (what === 'failed' && byName) { talking = 'aside'; speaker.fresh(); speaker.say(last && last.limit ? last.text : say('failed', tongue)); tellFloat(); }
  }
}

// Timers belong in the notch: it shows them, and rings. Is it not running, or is it for a time further away than a day, then
// Blob keeps the timer itself.
const pipes = TEST ? process.env.BLOB_PIPES || '' : 'real', notch = new Line(pipes && (TEST ? pipes + '-notch' : 'ridge-notch'));

// --- In Ridge ------------------------------------------------------------------------------------------
// While Ridge is in front, Blob is its side panel: Ridge opens its Claude panel, Blob jumps in at the face and is gone from
// the screen, and comes out again when you close the panel or go to another program. Ridge says by itself what it shows.
let ridge = null, inside = false, settling = 0, faceWas = null, rings = 0; // rings: until when a timer is ringing
// Which of the two were ever seen on this PC. Without them Blob doesn't talk about them.
const friends = { notch: false, ridge: false }, met = (who) => { if (!friends[who]) { friends[who] = true; if (store) store.write('friends.json', friends); if (float) tellPanel(); } };
{ const ask = notch.ask.bind(notch); notch.ask = async (...a) => { const r = await ask(...a); if (r) met('notch'); return r; }; }
const toRidge = pipes ? new Line(TEST ? pipes + '-ridge' : 'ridge-browser', { on: (m) => { met('ridge'); if (m.at) faceWas = m.at; ridge = m; if (m.easel) easelAt = Date.now(); else if (m.front) easelAt = 0; else setTimeout(() => { if (ridge && !ridge.front && !BrowserWindow.getFocusedWindow()) easelAt = 0; }, 250); settle(); }, gone: () => { ridge = null; settle(); } }) : null;
// The same when something fills the screen where it is, a video or a game: it leaves, and comes back afterwards. Call it or press
// its keys and it does come, for as long as you need it.
const full = new Full({ tell: () => settle() }), filled = () => { if (!full.areas.length || !float) return false; const b = screen.dipToScreenRect(null, float.display.bounds); return full.on([b.x, b.y]); };
let dived = false, diving = false, dives = 0; // dived: it went into Ridge, so that is where it comes out. diving: it is on its way
async function inRidge() { if (!S.ridge || !ridge || !ridge.front || ridge.easel) return false; // beside an easel it is Blob itself: it can draw on it. Beside your brief too when you talk to it: then the list comes (showBrief)
  menu.close(); const a = await toRidge.ask({ do: 'claude', to: 'toggle' }, 700); return !!(a && a.ok); }
// It stays out while it has something to do itself: talking with you, a timer, its own chat or the whiteboard.
const free = () => !hidden && !locked && !panel.open && !board.open && !menu.open && !words.open && !voice.on && !talking && !brain.busy && !looking && !hold && Date.now() > rings;
const side = () => !!(S.ridge && ridge && ridge.front && ridge.open);
function settle(ms = 140) { clearTimeout(settling); settling = setTimeout(() => { const to = side() || filled(); if (to && !inside && !free()) return settle(700); if (to && !inside) dive(); else if (!to && inside) surface(); }, ms); }
async function dive() {
  const mine = ++dives; if (!float.landing) float.out = { ...float.at }; inside = diving = true; float.halt(); dived = side(); // out: its own place, and that is not where it happens to be when it is still flying
  const at = dived && ridge.at, near = at && Math.hypot(at.x - float.at.x, at.y - float.at.y) > 40 && !still();
  if (near) { float.land(0, 0, { x: at.x, y: at.y }); await wait(230); }
  if (!inside || mine !== dives) return; does('leave'); await wait(170);
  if (inside && mine === dives) { diving = false; float.win.hide(); clearInterval(float.glide); float.landing = null; float.place(float.out); }
}
function surface() {
  const from = dived && ridge && ridge.front && faceWas && !still() ? faceWas : null, home = float.out || S.at || float.home();
  diving = false; clearInterval(float.glide); float.landing = null; float.place(from || home); if (from) float.landing = home; showBlob(); if (from) setTimeout(() => { if (!hold && !float.walks && !inside) float.land(0, 0, home); else if (!inside) float.landing = null; }, 90);
}
let inNotch = [];
const readTimers = (r) => { inNotch = r && Array.isArray(r.timers) ? r.timers.filter((t) => t && Number.isFinite(t.endsAt)).slice(0, 20) : []; return !!(r && r.ok); };
const lookTimers = async () => { readTimers(await notch.ask({ do: 'timers' }, 500)); };
async function setTimers(list) {
  for (const t of list) {
    if (t.off) { clock.take([t]); readTimers(await notch.ask({ do: 'timers-off' })); }
    else if (t.in > 86400 || !readTimers(await notch.ask({ do: 'timer', seconds: Math.round(t.in), label: t.text }))) clock.take([t]);
  }
}

// Music, the volume and notes: the notch has them. It hops when that worked, and only says something for a note, because over
// the next song you don't want to hear a voice. said: you said it right here, and Claude had nothing to do with it. After that it
// doesn't go on listening either: with music on, the next thing it would hear is the singer.
async function handOver(list, said) {
  let oops = '';
  for (const what of list) { const r = await notch.ask(what, 1500); if (!r || !r.ok) { oops = sorry(what, r, friends.notch); break; } }
  does(oops ? 'sorry' : 'hop'); fx(oops ? 'oops' : 'pop');
  if (!said) { if (oops) { brain.chat.msgs.push({ role: 'error', text: oops }); telling = true; tellAll(); } return; }
  if (list[0].do === 'note') onward = !!said.spoken; else if (voice.by === 'name' || voice.by === 'talk') voice.by = 'key';
  if (oops) aside(oops, said.spoken); else if (list[0].do === 'note') aside(say('noted', tongue), said.spoken); else { telling = false; tellAll(); }
}

// What it was asked to write down goes in Todoist. For a moment it also reminds you here by itself, whatever Todoist does.
// --- Your accounts ---------------------------------------------------------------------------------------
// Claude asks for something out of Notion, Gmail and so on, and reach.js gets it. Is something to be made or changed there, then
// it says what, word for word, and waits for your yes: a button, or saying it.
let more_ = []; // things to do in another account, after this one
const nextJob = () => { const j = more_.shift(); if (j) work(j); };
let files = null, reach = null, into = '', pending = null, then = null; // into: where it is looking; then: what comes after its voice
const nice = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}` : l[0]);
const NOFILES = () => Promise.reject(new Error('Your files are off in the settings.')), atWork = (name) => (isPlaces(name) ? { look: (n, what) => showPlaces(what), plan: () => Promise.reject(new Error('A map can’t be changed.')) } : !isFiles(name) ? reach : S.files && files ? files : { look: NOFILES, plan: NOFILES, carry: NOFILES }), titled = (name) => (isPlaces(name) ? 'the map' : isFiles(name) ? 'your files' : reach.called(name) || name);
async function lookInto(list) {
  const q = brain.last; into = `Looking ${list.every((r) => isPlaces(r.name)) ? 'on' : 'in'} ${nice([...new Set(list.map((r) => titled(r.name)))])}`; looking = Date.now(); tellAll(); does('peek');
  if (loudly()) meanwhile(list.length > 1 ? say('check', tongue) : isPlaces(list[0].name) ? say('map', tongue) : isFiles(list[0].name) ? say('files', tongue) : sayIn(titled(list[0].name), tongue));
  const found = await Promise.all(list.map((r) => atWork(r.name).look(r.name, r.what).then((text) => ({ name: isPlaces(r.name) ? 'Places' : isFiles(r.name) ? 'Files' : reach.called(r.name), text }), (e) => ({ name: r.name.replace(/["<>]/g, ''), text: `This could not be looked up. ${e.message} Tell them that in a few words.` }))));
  if (brain.last !== q || !brain.busy || !into) return; into = ''; looking = false; brain.given(found);
}
async function work(job) { // first only what exactly will be done
  const spoken = !!brain.last && brain.last.spoken, chat = brain.chat.id; into = isFiles(job.name) ? 'Going through your files' : `Getting it ready for ${titled(job.name)}`; looking = Date.now(); telling = telling || !panel.open; tellAll(); let p = null, bad = '';
  try { p = await atWork(job.name).plan(job.name, job.what); } catch (e) { bad = e.stopped ? '' : e.message; }
  const stopped = !into; into = ''; looking = false; if (stopped || brain.chat.id !== chat) return tellAll();
  if (bad) return oh(bad, spoken); if (p.done) { brain.news.push(p.done); does('hop'); fx('pop'); tellAll(); voice.by = 'key'; return; }
  const want = wantsFile(brain.last && brain.last.text), sure = !!p.calls && want.asked && p.calls.every((c) => c.tool === SAVE); // a file you asked for yourself: it needs no second yes
  offer({ ...p, sure, go: async () => { const r = await atWork(p.name).carry(p); if (r.saved && r.saved.length) { brain.news.push(`Saved in their Downloads: ${r.saved.join(', ')}.`); got = r.paths || []; if (want.see) showFile(got[0]); } return r.link; } }, spoken);
}
let got = []; // files that have just come in
const showFile = (p) => { if (p && SHOWS.test(p)) openFile({ file: { path: p } }); };
function oh(text, spoken) { brain.chat.msgs.push({ role: 'error', text }); store.keep(brain.chat); does('sorry'); fx('oops'); voice.by = 'key'; telling = !panel.open; tellAll(); if (spoken && S.aloud !== 'off') { speaker.fresh(); talking = 'aside'; speaker.say(text); tellFloat(); } }
function offer(o, spoken = !!brain.last && brain.last.spoken) {
  const id = Date.now().toString(36), mail = o.calls ? paperOf(o) : null; if (mail && post) { const r = post.rows.find((x) => x.from && String(mail.to || '').includes(x.from)); if (r && r.name) mail.who = r.name; } pending = { ...o, id, spoken }; brain.chat.msgs.push({ role: 'ask', id, text: o.text, detail: o.detail, ...(o.word ? { word: o.word } : null), ...(mail ? { mail } : null) }); store.keep(brain.chat); does('hop'); telling = !panel.open; if (panel.open && LISTS.includes(view)) view = 'chat'; if (o.sure) return agree(true); tellAll(); // what it is going to do has to be in sight, with its buttons
  if (spoken && S.aloud !== 'off') { sentence = ''; speaker.fresh(); talking = 'answer'; speaker.say(o.word ? say(o.word, tongue) : tongue === 'fr' ? say('offer', tongue) : `${o.text}? Say yes, and I’ll do it.`); tellFloat(); } if (!panel.open && (!spoken || o.word)) openPanel('chat', { quiet: true });
}
const changedMail = () => { const m = pending && brain.chat.msgs.find((x) => x.id === pending.id); return m && m.mail && m.mail.mine ? ` They had changed the mail by hand to: ${m.mail.body.replace(/<\/?happened>/gi, '').slice(0, 4000)}` : ''; };
const mark = (how, more) => { const m = pending && brain.chat.msgs.find((x) => x.id === pending.id); if (m) Object.assign(m, { how, ...more }); };
function drop() { const p = pending; mark('no'); pending = null; more_ = []; tellAll(); if (p && p.settle) p.settle(false); }
// You write in the mail that is waiting: that is what goes out, also when you say "send it".
function rewriteMail(o) {
  const m = pending && o && o.id === pending.id && brain.chat.msgs.find((x) => x.id === o.id); if (!m || !m.mail || !pending.calls) return;
  rewrite(pending.calls[0], o); for (const k of ['to', 'subject', 'body']) if (typeof o[k] === 'string') m.mail[k] = o[k]; m.mail.mine = true;
}
async function agree(yes, draft) {
  const p = pending; if (!p) return; if (p.settle) { if (!yes) return drop(); mark('done'); pending = null; tellAll(); return p.settle(true); } // it was waiting for this
  const card = brain.chat.msgs.find((x) => x.id === p.id); if (yes && card && card.mail && p.calls) {
    if (draft && p.calls[0].tool !== 'create_draft') { toDraft(p.calls[0]); Object.assign(p, { word: '', text: 'Saved as a draft in Gmail' }); card.mail.kind = 'draft'; delete card.word; }
    const no = card.mail.mine && mail(JSON.parse(JSON.stringify(p.calls[0].input))); if (no) { brain.chat.msgs.push({ role: 'error', text: no }); does('sorry'); tellAll(); return; } // an address that isn't one, or no words: it stays there to change
  } if (!yes) { drop(); brain.news.push(`They said no to this, so it was not done: ${p.text}.`); voice.by = 'key'; does('hop'); return; }
  mark('busy'); pending = null; into = DOING; looking = Date.now(); tellAll(); const m = brain.chat.msgs.find((x) => x.id === p.id); let bad = '', link = ''; sentence = ''; got = []; // sentence: what he asked you is answered, so it doesn't stand there a second time
  try { link = (await p.go()) || ''; } catch (e) { bad = e.message; link = e.open || ''; }
  into = ''; looking = false; Object.assign(m || {}, { how: bad ? 'bad' : 'done', ...(link ? { link } : null) }); brain.news.push(bad ? `This did not work: ${p.text}. ${bad}` : `Done: ${p.text}.`); store.keep(brain.chat);
  if (bad) { oh(bad, p.spoken); if (link && !panel.open) bubble(bad, [{ text: 'Open the mail', go: () => FROM.panel.link(link) }], 20000); return; } does('joy'); fx('pop'); if (p.spoken) onward = true; else voice.by = 'key'; tellAll(); if (p.spoken) aside(say(p.word === 'send' ? 'sent' : p.word === 'delete' ? 'deleted' : /in your Downloads/.test(p.text) ? 'saved' : 'done', tongue), true);
  if (got.length && !panel.open) { const [f] = got; bubble(`${path.basename(f)} is in your Downloads.`, SHOWS.test(f) ? [{ text: 'Open it', go: () => showFile(f) }] : [{ text: 'Show it', go: () => openFile({ file: { path: f } }, true) }], 16000); }
  if (/^Todoist$/.test(p.name || '') && !bad) setTimeout(() => tasks.on && tasks.load(true), 1500); nextJob();
}

async function jobs(list) {
  const oops = (text) => { brain.chat.msgs.push({ role: 'error', text }); does('sorry'); telling = true; tellAll(); };
  clock.take(list.filter((j) => j.due && j.timed && j.due > new Date()).map((j) => ({ in: Math.round((j.due - Date.now()) / 1000), text: j.title })));
  try { await tasks.work(brain.last && brain.last.tasks ? list : list.filter((j) => !j.done)); } catch (e) { if (e.off) tasks.on = false; oops(`That isn’t in Todoist yet. ${e.message}`); }
}
// --- Helpers, and what it suggests (crew.js, nudge.js) ------------------------------------------------------
let crew = null, plate = null, chips = [], back_ = [], had = {}, crewSoon = 0; // plate: the cards that wait for your yes; chips: what the buttons in the bubble do; back_: helpers that are done and you don't know it yet
const sendOff = ({ name, task, from = [], tabs = false, makes = '' }) => crew.send({ name, task, tabs, makes, from: S.accounts && reach ? [...new Set(from.map((n) => reach.called(n)).filter(Boolean))] : [] });
// A bubble with something to press under it. list: [{ text, ask } or { text, go }]
function bubble(text, list, ms) { if (board.open) return murmur(text); chips = list; telling = false; words.show([{ id: `b${Date.now()}`, who: 'blob', text }, { id: `c${Date.now()}`, who: 'chips', list: list.map((c) => c.text) }], { dark: dark(), for_: ms || 9000 + text.length * 60 }); }
function chip(i) { const c = chips[i]; if (!c) return; chips = []; words.close(); if (c.go) return c.go(); voice.by = 'key'; telling = true; ask({ text: c.ask }); }
const calmNow = () => !(asleep || hidden || inside || locked || panel.open || words.open || menu.open || voice.on || talking || brain.busy || looking || float.walks || filled()) && powerMonitor.getSystemIdleTime() < 90;
function crewTold(h, what) {
  if (!crewSoon) crewSoon = setTimeout(() => { crewSoon = 0; notch.ask({ do: 'helpers', list: crew.short() }); if (menu.open) menu.win.tell('mates', { mates: crew.short() }); if (panel.open && (view === 'crew' || view === 'chat')) tellPanel(); }, 350);
  if (what === 'step') return; brain.news.push(what === 'done' ? `An agent is done with “${h.name}”. What came out of it: ${h.text.slice(0, 2500).replace(/<\/?happened>/gi, '')}` : `The agent for “${h.name}” didn’t manage it: ${h.why}`);
  setTimeout(() => notch.ask({ do: 'helpers', list: crew.short() }), 21000); back_.push(h.id); tellBack();
}
function tellBack() { // it is done: you hear it when you have a moment
  if (!back_.length) return; if (panel.open && view === 'crew') { back_ = []; fx('pop'); return; } if (menu.open || (!calmNow() && !TEST)) return void setTimeout(tellBack, menu.open ? 3000 : 15000); // in his menu you see it already
  const list = back_.splice(0).map((id) => crew.find(id)).filter(Boolean); if (!list.length) return; const h = list[0]; does(h.state === 'done' ? 'joy' : 'sorry'); fx('pop');
  bubble(list.length > 1 ? `${list.length} agents are done: ${nice(list.map((x) => x.name))}.` : h.state === 'done' ? `${h.name}: ${headline(h.text)}` : `${h.name}: that didn’t work. ${h.why}`, [...(list.length === 1 && h.file ? [{ text: 'Open it', go: () => openFile(h) }] : []), { text: 'Show me', go: () => openPanel('crew', { open: h.id }) }], 16000);
}
// What is open in Ridge: titles and addresses, without what stands behind a ? (that can hold something private). Not your own machine either.
async function openTabs() {
  const r = toRidge ? await toRidge.ask({ do: 'tabs' }, 1500) : null; if (!r || !r.ok || !Array.isArray(r.tabs)) return null; const out = new Map();
  for (const t of r.tabs) { try { const u = new URL(t.url); if (!/^https?:$/.test(u.protocol) || /^(?:localhost|127\.|10\.|192\.168\.|\[)/.test(u.hostname)) continue; const url = (u.origin + u.pathname).slice(0, 200); if (!out.has(url)) out.set(url, { title: String(t.title || u.hostname).replace(/[<>\s]+/g, ' ').trim().slice(0, 100), url }); } catch {} } return [...out.values()].slice(0, 30);
}
// A helper's page as a file in Documents\Blob. A PDF is printed out of a window nobody sees, in which nothing can run.
async function makePage(p) {
  const dir = TEST ? process.env.OUT || os.tmpdir() : path.join(app.getPath('documents'), 'Blob'), end = p.kind === 'pdf' ? '.pdf' : '.docx', name = fileName(p.title); fs.mkdirSync(dir, { recursive: true });
  let to = path.join(dir, name + end); for (let n = 2; fs.existsSync(to); n++) to = path.join(dir, `${name} ${n}${end}`); const src = path.join(app.getPath('temp'), `blob-page-${Date.now()}.html`); fs.writeFileSync(src, pageHtml(p));
  const w = new BrowserWindow({ show: false, width: 794, height: 1123, webPreferences: { offscreen: true, javascript: false, sandbox: true, partition: 'page' } });
  try {
    await w.loadFile(src); await wait(350); const pic = await w.webContents.capturePage(), thumb = `data:image/jpeg;base64,${pic.resize({ width: 330, quality: 'best' }).toJPEG(84).toString('base64')}`; let pages = 0;
    if (p.kind === 'pdf') { const foot = '<div style="width:100%;padding:0 20mm;font:8px Inter,Segoe UI,sans-serif;color:#8a8b93;text-align:right"><span class="pageNumber"></span> / <span class="totalPages"></span></div>', pdf = await w.webContents.printToPDF({ printBackground: true, preferCSSPageSize: true, displayHeaderFooter: true, headerTemplate: '<i></i>', footerTemplate: foot }); pages = pagesIn(pdf); fs.writeFileSync(to, pdf); } else fs.writeFileSync(to, wordOf(p));
    return { path: to, name: path.basename(to), kind: p.kind, pages, thumb };
  } finally { w.destroy(); fs.rm(src, () => {}); }
}
const openFile = (h, folder) => { const f = h && h.file; if (!f || !fs.existsSync(f.path)) return aside('That file isn’t there anymore.'); if (TEST) return void console.log('OPENS', path.basename(f.path), !!folder); if (folder) shell.showItemInFolder(f.path); else shell.openPath(f.path); };
function onTheWay(cards) { // agents that went off at once: their cards stand under the answer, with what each one is doing
  brain.chat.msgs.push({ role: 'plate', id: Date.now().toString(36) + 's', how: 'all', cards: cards.map((c) => ({ name: c.name, what: c.what, helper: sendOff(c).id })) }); store.keep(brain.chat); tellAll();
}
function lay(cards, why = '') { // the cards: what it could take off your hands
  const id = Date.now().toString(36); plate = { id, cards }; brain.chat.msgs.push({ role: 'plate', id, ...(why ? { why } : null), cards: cards.map(({ name, what }) => ({ name, what })) }); store.keep(brain.chat); does('hop'); if (!panel.open) openPanel('chat', { quiet: true }); else { view = 'chat'; tellAll(); }
}
function take(list, spoken) {
  const p = plate, m = p && brain.chat.msgs.find((x) => x.id === p.id); if (!m) return; for (const i of list) if (p.cards[i] && !m.cards[i].helper) m.cards[i].helper = sendOff(p.cards[i]).id;
  if (!list.length || m.cards.every((c) => c.helper)) { m.how = list.length ? 'all' : 'no'; plate = null; } store.keep(brain.chat); does('hop'); fx('pop'); tellAll(); brain.news.push(list.length ? `They took these from your cards, and helpers are working on them: ${list.map((i) => p.cards[i].name).join('; ')}.` : 'They didn’t want the things on your cards now.');
  if (spoken) aside(tongue === 'fr' ? (list.length ? 'C’est parti.' : 'D’accord, pas maintenant.') : list.length ? (list.length > 1 ? 'On it, all of them.' : 'On it.') : 'Okay, not now.', true);
}
function talkOf(h) { quiet(); brain.fresh(); brain.chat.title = h.name; brain.chat.msgs.push({ role: 'user', text: h.task.slice(0, 1200) }, { role: 'claude', text: h.text, by: 'An agent' }); store.keep(brain.chat); view = 'chat'; tellAll(); }
async function showPlate() { const b = await getBrief(true), cards = b ? plateOf(b, S.accounts && reach ? ['Gmail', 'Google Calendar', 'Notion'].filter((n) => reach.names.includes(n)) : []) : []; if (!cards.length) return aside('It isn’t there any more.'); brain.fresh(); lay(cards); }
async function suggest() {
  if (!S.suggest || TEST || !calmNow()) return; const now = new Date(), h = now.getHours(), r = S.calendar && friends.notch ? await notch.ask({ do: 'day' }, 900) : null, b = S.helpers && friends.ridge && h >= 7 && h < 15 && !Object.keys(had).some((k) => k === `plate ${isoDay(now)}`) ? await getBrief() : null;
  const n = nudge({ now, events: r && r.ok && Array.isArray(r.events) ? r.events : [], tasks: tasks.on ? tasks.list.filter((t) => t.due && !tasks.going.has(t.id)).map((t) => ({ id: t.id, title: t.title, day: isoDay(t.due) })) : [], brief: b, had, helpers: S.helpers }); if (!n || !calmNow()) return;
  had = keepHad({ ...had, [n.id]: Date.now() }); store.write('suggested.json', had); said_ = Date.now(); does('hop'); bubble(n.text, n.chips.map((c) => ({ text: c.text, ask: c.ask, ...(c.do === 'plate' ? { go: showPlate } : null) })), 20000);
}
const isoDay = (d) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const LIST = /^\W*(?:(?:hey|ok|okay)\W+)?(?:blob\W+)?(?:please\s+)?(?:open|show(?:\s+me)?|see)\s+(?:the\s+|my\s+)?(?:to-?\s?dos?|tasks|todoist)(?:\s+list)?\W*(?:please)?\W*$/i;
function openTodo() { tasks.load(); openPanel('todo'); }

// To another tab in Ridge. true: that was it. Without the word "tab" (sure false) it may have been a question after all.
async function toTab(what, spoken) {
  const r = toRidge ? await toRidge.ask({ do: 'tab', ...what }, 1200) : null, ok = !!(r && r.ok);
  if (!ok && what.sure === false) return false;
  const on = !!spoken && voice.by !== 'key'; // "next tab", "next tab": your hands are busy, so it listens on
  if (ok) { does('hop'); fx('pop'); telling = false; tellAll(); if (on) setTimeout(() => { if (!voice.on && !talking && !brain.busy) more(); }, 300); } else { does('sorry'); fx('oops'); onward = on; aside(say(r ? 'notab' : 'noridge', tongue), spoken); }
  return true;
}

// --- Making something -------------------------------------------------------------------------------------------
// Slides, a document, a 3D model: Claude's own app makes it. It opens with the whole request filled in, and you press Enter (make.js).
async function toClaude(job) {
  const h = handOff(job, TEST || !!app.getApplicationNameForProtocol('claude://')); if (h.copy) copied.writeText(h.copy);
  try { if (!TEST) await shell.openExternal(h.open); } catch (e) { log(e); return oh('Claude didn’t open. Is its app on this PC?', !!brain.last && brain.last.spoken); }
  brain.chat.msgs.push({ role: 'ask', id: Date.now().toString(36), text: h.name, detail: job.what, how: 'claude', link: h.open, ...(h.copy ? { copied: true } : null) }); store.keep(brain.chat);
  brain.news.push(`Claude’s own app is open with your request for it (${h.name}) ${h.copy ? 'on their clipboard: they still have to paste it there and press Enter' : 'filled in: they still have to press Enter there'}. You can’t see what it makes, or whether it is ready.`);
  does('joy'); fx('pop'); await closePanel(); telling = true; tellAll(); if (h.copy) aside(say('paste', tongue), !!brain.last && brain.last.spoken);
}

// --- Your programs, and its hands -----------------------------------------------------------------------------
// To a window that is open, or a program that isn't. false: there is nothing by that name, so it was a question after all.
const hands = new Hands({ real: !TEST, log }), apps = new Apps({ hands }), frame = new Frame(), pointer = new Pointer(); let driver = null, two = null; // driver: the one of the two that works now
async function toApp(name, spoken, { there } = {}) {
  const sure = there === undefined, r = await apps.open(name, { there }).catch((e) => (log(e), null)); if (!r) { if (sure) { does('sorry'); aside(say('noapp', tongue), spoken); } return false; }
  const on = !!spoken && voice.by !== 'key'; does('hop'); fx('pop'); telling = false; tellAll(); if (r.how === 'open') murmur(`${say('opening', tongue)} ${r.name}`); if (on && !sure) setTimeout(() => { if (!voice.on && !talking && !brain.busy) more(); }, 300); return true;
}
// Computer use: with his own mouse (second.js), or with yours when that is the only way, or when you say so (driver.js). They do the work and
// hold the brakes. Here is what you see and hear of it.
async function drive(task, spoken, yours, borrowed) { // yours: your own words, that didn't go past Claude first. borrowed: you said yes to that he takes your mouse, for this window
  if (!S.hands) return aside(say('nohands', tongue), spoken); if (driver.on || looking || brain.busy) return; const chat = brain.chat;
  if (yours) { chat.msgs.push({ role: 'user', text: task }); if (!chat.title) chat.title = task.slice(0, 60); }
  const mine = !!borrowed || MINE.test(task); driver = mine ? two.yours : two.his; if (borrowed) await hands.ask({ do: 'focus', window: borrowed });
  menu.close(); if (mine && board.open) board.close(); if (panel.open) await closePanel(); driver.spoken = !!spoken; const said = voice.by, busy = (line) => { looking = Date.now(); into = line; telling = true; tellAll(); }; driver.busy = busy; busy(mine ? (tongue === 'fr' ? 'Je regarde ton écran' : 'Looking at your screen') : tongue === 'fr' ? 'Je m’en occupe, continue' : 'On it. You can go on'); does('peek'); driver.esc(true); let r = null, bad = null;
  try { r = await driver.go(task, { model: S.model === 'best' ? 'opus' : 'sonnet' }); } catch (e) { bad = e; if (!e.stopped) log(e); }
  frame.hide(); globalShortcut.unregister('Escape'); looking = false; into = ''; if (pending && pending.settle) drop(); voice.by = said;
  if (r && r.borrow) { tellAll(); return offer({ text: 'Borrow your mouse and keyboard for this', detail: `${r.say}\nLeave the mouse alone until I’m done: moving it stops me.`, settle: (yes) => { if (yes) drive(`${task}\n(Part of it may be done already. What was left: ${r.say})`, spoken, false, r.window || 1); } }, !!spoken); }
  const text = bad ? bad.message : r.say;
  brain.news.push(`On their screen you were asked to do this: “${task.slice(0, 400)}”. ${bad ? `It was stopped halfway: ${text}` : r.ok ? `That is done. You said: “${text}”` : `It did not get to the end. You said: “${text}”`}`);
  chat.msgs.push({ role: bad && !bad.stopped ? 'error' : 'claude', text }); store.keep(chat); does(r && r.ok ? 'joy' : bad && bad.stopped ? 'hop' : 'sorry'); fx(r && r.ok ? 'pop' : 'oops'); telling = !panel.open; unread = !panel.open && !spoken; tellAll();
  if (spoken && S.aloud !== 'off' && !(bad && bad.stopped)) { speaker.fresh(); talking = 'aside'; onward = voice.by !== 'key'; speaker.say(text); tellFloat(); } else voice.by = 'key';
}
// A picture for the driver, of the screen where the window in front is, and how its dots become the real ones.
async function sight(part, long) {
  if (!part || !driver.display) { const f = await hands.ask({ do: 'front' }), w = f && f.front && f.front.w > 0 && !/^blob$/i.test(f.front.exe) ? f.front : null; driver.display = w ? screen.getDisplayMatching(screen.screenToDipRect(null, { x: w.x, y: w.y, width: w.w, height: w.h })) : driver.display || float.display; }
  const d = driver.display, o = screen.dipToScreenPoint({ x: d.bounds.x, y: d.bounds.y }), real = { width: d.size.width * d.scaleFactor, height: d.size.height * d.scaleFactor };
  frame.show(d, S.color === 'custom' ? S.custom : BLOB_COLORS[S.color] || BLOB_COLORS.blue, dark());
  const shot = await eye.look(d, own_(), part ? { x: part.x * d.size.width, y: part.y * d.size.height, width: part.w * d.size.width, height: part.h * d.size.height } : undefined, long);
  return { ...shot, at: (x, y) => ({ x: Math.round(o.x + Math.max(0, Math.min(1, x / shot.size.width)) * (real.width - 1)), y: Math.round(o.y + Math.max(0, Math.min(1, y / shot.size.height)) * (real.height - 1)) }) };
}
function makeDrivers(run) {
  const both = { hands, run, tell: (line) => driver.busy(line),
    confirm: (text, detail) => new Promise((yes) => { looking = false; into = ''; offer({ text, detail, settle: async (y) => { if (panel.open) await closePanel(); if (driver.on) driver.busy(tongue === 'fr' ? 'Un instant' : 'One moment'); yes(y); } }, driver.spoken); }) };
  return { his: new Second({ ...both, point: pointer, window: (name) => apps.quiet(name) }), yours: new Driver({ ...both, see: sight, open: (name) => apps.open(name),
    cursor: () => { const c = screen.dipToScreenPoint(screen.getCursorScreenPoint()); return [c.x, c.y]; },
    apart: (on) => { for (const w of [float.win, panel.win, board.win]) if (w && !w.isDestroyed()) w.setIgnoreMouseEvents(on); },
    esc: (on) => { if (!on) globalShortcut.unregister('Escape'); else if (!globalShortcut.isRegistered('Escape')) globalShortcut.register('Escape', () => driver.stop()); } }) };
}

// --- Its voice -----------------------------------------------------------------------------------------------
// Your morning brief, in Ridge.
let paper = null; // as it was when you asked: its numbers are what Claude means
async function changeBrief(list) {
  const r = await toRidge.ask({ do: 'brief-edit', list }, 1500), ok = !!(r && r.ok); brain.news.push(ok ? `The brief was changed: ${inShort(list).replace(/\n/g, '; ')}.` : 'The brief could not be changed: Ridge didn’t answer.');
  if (ok) { if (panel.open && view === 'brief') { await getBrief(true); tellPanel(); } does(list.some((c) => c.what === 'done') ? 'joy' : 'hop'); fx('pop'); if (list.some((c) => c.what === 'done')) setTimeout(() => tasks.on && tasks.load(true), 25000); return; }
  oh('Your brief didn’t change: Ridge didn’t answer.', false);
}

// The same brief as a list beside Blob, with a box to tick at every thing. While it talks, the thing it is talking about is lit.
let lit = 0, trouble = '', briefWas = ''; const LISTS = ['brief', 'mail']; // pages where it can talk about one row after the other
const getBrief = async (keep) => { const r = toRidge ? await toRidge.ask({ do: 'brief' }, 900) : null; if (!r || !r.ok || !Array.isArray(r.items)) return null; if (keep) paper = r; return r; };
function lineNow() { // under the list: what you say, and what it says to that
  const { msgs } = brain.chat, last = msgs[msgs.length - 1];
  if (voice.on) { const t = unnamed(voice.text); return { who: 'you', text: t ? t.slice(-160) : voice.ready ? 'Listening' : 'One moment', wait: !t }; }
  if (talking) return { who: 'blob', text: sentence || 'One moment', wait: !sentence };
  if (brain.busy || looking) return { who: 'blob', text: into || (listing ? 'Looking at your list' : 'Thinking'), wait: true };
  if (trouble) return { who: 'blob', text: trouble };
  return last && last.role === 'error' && Date.now() - lastAt < 15000 ? { who: 'blob', text: last.text } : null;
}
const briefNow = () => ({ ...(paper ? briefPage(paper) : { none: true }), lit: talking ? lit : 0, line: lineNow(), talks: !!(talking || voice.on || brain.busy) });
function tellBrief() { const b = { lit: talking ? lit : 0, line: lineNow(), talks: !!(talking || voice.on || brain.busy) }, key = JSON.stringify(b); if (key !== briefWas && panel.win && !panel.win.isDestroyed()) { briefWas = key; panel.win.tell('brief', b); } }
// Your mail as a list. It gives false when Gmail didn't answer: then Claude tries it the long way.
let post = null; // { rows, at }
const mailNow = () => ({ ...(post ? mailPage(post.rows) : { none: true }), lit: talking ? lit : 0, line: lineNow(), talks: !!(talking || voice.on || brain.busy) });
async function showMail(text = 'new mail', spoken = false) {
  quiet(); lit = 0; trouble = ''; briefWas = ''; looking = Date.now(); into = MAILS; telling = !panel.open; does('peek'); tellAll(); if (loudlyFor(spoken)) meanwhile(sayIn('Gmail', tongue));
  const of = round, rows = await Promise.race([reach.newest(text.slice(0, 600)), wait(12000)]); if (round !== of) return true; const stopped = !into; into = ''; looking = false; if (stopped || brain.busy) { tellAll(); return true; } if (!rows) { tellAll(); return false; }
  post = { rows, at: Date.now() }; telling = false; if (panel.open && view === 'mail') tellPanel(); else await openPanel('mail', { quiet: spoken });
  const words_ = mailWords(rows, spoken ? tongue : 'en'); brain.news.push(`Their mail is on their screen as a list, and you said: “${words_.replace(/[“”<>{}]/g, '')}”`); if (spoken) { onward = true; aside(words_, true); } return true;
}
const mailOf = (id) => post && post.rows.find((r) => r.id === id);
const openMail = (id) => { const r = mailOf(id); if (r && /^[0-9a-z]+$/i.test(r.thread) && !TEST) shell.openExternal(`https://mail.google.com/mail/u/0/#all/${r.thread}`); };
const answerMail = (id) => { const r = mailOf(id); if (!r) return; quiet(); view = 'chat'; brain.fresh(); voice.by = 'key'; brain.news.push(`The mail they mean has message id ${r.id.replace(/\W/g, '')} in Gmail.`); ask({ text: `Write a reply to the mail from ${(r.name || r.from).replace(/[{}<>|]/g, '')}: “${r.subject.replace(/[{}<>|]/g, '').slice(0, 120)}”` }); };
async function showBrief({ read = false, spoken = false } = {}) {
  quiet(); lit = 0; trouble = ''; briefWas = '';
  if (!(await getBrief(true))) { paper = null; if (spoken) { voice.by = 'key'; return aside(say('nobrief', tongue), true); } return openPanel('brief'); }
  if (panel.open && view === 'brief') tellPanel(); else await openPanel('brief', { quiet: spoken });
  if (read) readBrief();
}
// Out loud, without asking Claude: it begins at once. After it you can just go on talking, when you said this out loud too.
function readBrief() {
  if (!paper || brain.busy || voice.on) return;
  const words_ = readOut(paper, tongue); brain.news.push('You just read their morning brief out loud to them, and asked what they want to start with. They have it on their screen as a list.');
  speaker.fresh(); speaker.lang = tongue; todo = []; did = 0; sentence = ''; then = null; talking = 'answer'; tellFloat(); lastAt = Date.now();
  if (S.hey) { ears.listen(); float.win.tell('ear', { to: 'over' }); } // you can cut in
  aloud(words_, true); tellAll();
}
async function tickBrief(id) { // it looks first whether that thing is still the same one: the brief may have been made again
  const was = paper && paper.items.find((x) => x.id === id); if (!was) return; const r = await getBrief(true), it = r && paper.items.find((x) => x.in === was.in && x.title === was.title);
  trouble = ''; if (it) { const on = !it.done; if (on) does('joy'); it.done = on; tellPanel(); const a = await toRidge.ask({ do: 'brief-edit', list: [{ what: on ? 'done' : 'undo', id: it.id, name: it.title }] }, 1500); if (a && a.ok) { brain.news.push(`They ${on ? 'ticked off' : 'unticked'} “${it.title}” in their brief.`); return; } it.done = !on; }
  if (!it && r) return tellPanel(); trouble = 'That isn’t ticked off: Ridge didn’t answer. Is it open?'; does('sorry'); tellPanel();
}
const helpWith = (id) => { const it = paper && paper.items.find((x) => x.id === id); if (!it) return; quiet(); view = 'chat'; brain.fresh(); voice.by = 'key'; ask({ text: `${it.in === 'offers' ? 'Do this one from my brief' : 'Help me with this one from my brief'}: “${String(it.title).replace(/[{}<>]/g, '').slice(0, 120)}”`, brief: true }); };

// The easel you have open in Ridge. Typing in Blob's own chat takes Ridge out of the front, so it remembers it for as long as you stay in that chat.
let easelAt = 0, easelWas = '', easelNow = false; // when it was last in front of you; what Claude saw of it; whether it came along this time
const onEasel = () => !!(ridge && (ridge.easel || (easelAt && panel.open)));
async function changeEasel(list) {
  const r = await toRidge.ask({ do: 'easel-edit', list }, 6000), ok = !!(r && r.ok);
  brain.news.push(ok ? `The easel was changed: ${easelShort(list)}.${r.wrong && r.wrong.length ? ` ${r.wrong.length} of the lines did not work: ${JSON.stringify(r.wrong).slice(0, 400)}` : ''}` : 'The easel could not be changed: nothing on it is different.');
  if (ok) { does('hop'); fx('pop'); } else oh('Your easel didn’t change: I couldn’t reach it in Ridge.', false);
}

const loudlyFor = (spoken) => S.aloud === 'always' || (S.aloud === 'talk' && !!spoken), loudly = () => !!brain.last && loudlyFor(brain.last.spoken);
function speaks(listens) { talking = 'answer'; tellFloat(); if (listens) { ears.listen(); float.win.tell('ear', { to: 'over' }); } } // it goes on listening while it speaks, so that you can cut in
// Looking something up takes seconds, and a silence sounds as if he hadn't heard you. So he says at once what he is doing. That is not
// the answer yet (filler): do you go on talking, then your question grows, as if he had said nothing.
let filler = false;
function meanwhile(line) { if (!speaker.can || talking || voice.on) return; filler = true; speaks(voice.by !== 'key' || S.aloud === 'talk'); speaker.say(line); }
function aloud(text, whole) {
  const { text: words, list } = signs(text, whole); todo.list = list; if (!words && !whole) return;
  if (!speaker.can) marks(text, whole);
  if (words.trim()) filler = false; if (!talking) speaks(!!brain.last && brain.last.spoken);
  speaker.slow = teaching(text); speaker.follow(speaker.can ? words : words.replace(/[\ue000-\uf8ff]/g, ''), whole);
  if (whole && !speaker.left) spokeAll();
}
const teaching = (text) => /\{\{\s*step\b/i.test(text || ''); // it explains something: slower, and you get time to think
const spokeAll = () => float.win.tell('sound-end');
const upTo = (id) => { while (todo.length && todo[0].before <= id) { const m = todo.shift(); if (todo.list && todo.list[m.n]) act(todo.list[m.n]); } }; // its voice has got this far
function said(what, data, id) { // the voice program says: a piece of sound, or that everything is made
  if (what === 'sign') { todo.push(data); if (!speaker.left && !talking) upTo(Infinity); return; }
  if (what === 'sound') float.win.tell('sound', { data, id });
  else if (what === 'windows') { float.win.tell('speak', { text: data, lang: speaker.lang, slow: speaker.slow }); talking = ''; } else if (what === 'done' && !brain.busy && into !== MAILS) spokeAll();
}
let echoWas = '';
let onward = false; // it did what you said and says so in a word ("Sent."): after that it listens on, as after an answer
function spoken() { // and now you have heard all of it
  const was = talking; talking = ''; if (was === 'answer') upTo(Infinity);
  const now_ = was === 'answer' && !voice.on && then; if (now_) { then = null; earRest(); tellAll(); now_(); return; }
  if ((was === 'answer' || (was === 'aside' && onward)) && !voice.on) { onward = false; if (voice.by !== 'key') more(); else { earRest(); rest(); } }
  tellAll();
}
function quiet() { filler = false; for (const m of todo.splice(0)) if (todo.list && todo.list[m.n] && todo.list[m.n].draw) act(todo.list[m.n]); if (speaker) speaker.hush(); if (talking || voice.on) float.win.tell('hush'); if (talking) { talking = ''; if (!voice.on) earRest(); tellAll(); } }
// After an answer to something you said it goes on listening, so that you can just reply. Thirty times at most. A television doesn't
// keep it going: what isn't meant for it ends the talk ({{nothing}}). by: name, chat, or talk (the shortcut, a button).
function more() { if ((voice.by === 'chat' || S.goOn) && voice.turns < 30 && !locked && !hidden) { voice.turns++; startTalk(false, { again: true }); } else { voice.by = 'key'; earRest(); tellAll(); } }

// --- Talking ------------------------------------------------------------------------------------------------
let holds = false; // you are cutting in: setting the microphone back would throw away the words you have just said
const cutIn = (go) => { holds = true; try { return go(); } finally { holds = false; } };
const earRest = () => !holds && float.win.tell('ear', { to: S.hey && !hidden && !locked ? 'name' : 'off' });
// Called by its name: the first words are "hey Blob" itself, and maybe its own "Yeah?".
const NAMED = /^.*?\b(?:hey|hi|hay|hei|ey|eh|ay|aye|a|he|they|say|pay|paid|okay|ok|yo|hello|hé|eh|et|dis|salut|coucou)\W*(?:the\W+|le\W+)?(?:blob\w*|bob|blop\w*|glob|blab\w*|bloop|plop|plob|blub\w*|lob|blah|blad\w*|blog|block|blood|bloob|globe)\b[\s,.!?:-]*/i, OWN = /^(?:yeah|hey|hi|oui)\s*\?\s*(?=\S)/i;
const LIKE = /^\W*(?:hey|hi|hay|ey|eh|ay|aye|pay|paid|okay|ok|yo|hello)\W+(?:the\W+)?\w+\b[\s,.!?:-]*/i; // it was called, so whatever was written down, those two words were its name
const unnamed = (t) => (voice.by === 'name' ? t.replace(NAMED.test(t) ? NAMED : voice.again ? /^$/ : LIKE, '').replace(OWN, '') : t);
// by: 'name' when it was called; back, spoke: see float.js; again: it listens for something more.
async function startTalk(withScreen, { by = 'key', back, spoke, again, before = '' } = {}) {
  if (driver && driver.on && !pending) return driver.stop(); // busy on your screen: this button is the brake
  if (voice.on === true) return finishTalk();
  if (voice.on || brain.busy || looking) return does('sorry'); // it is still busy with the last one
  quiet(); if (S.accounts && reach) reach.again(); if (S.aloud !== 'off') speaker.ready(); // his voice needs a second and a half to wake up
  onward = false; if (!again) { freshen(); Object.assign(voice, { by: by === 'key' && S.sendTalk ? 'talk' : by, turns: 0, taken: 0 }); fx('listen'); }
  Object.assign(voice, { on: true, ready: false, text: before, before, screen: !!withScreen, again: !!again }); // before: what you had said already, when you go on after a pause
  const boxed = by === 'key' && !again && !S.sendTalk; // you want to read your words before they go: that takes the panel
  if (!boxed && !panel.open) { if (hidden || inside) showBlob(); menu.close(); float.halt(); wake(); telling = true; brain.warm(); rest(); }
  if (by === 'name' || again) { ears.begin(); float.win.tell('ear', { to: 'talk', back, spoke, short: again && !spoke && asking() ? 'think' : !!again }); } // you may be talking already: first the ear, then the window
  if (boxed && !panel.open) await openPanel('chat'); else if (panel.open && view !== 'chat' && (view !== 'brief' || boxed)) view = 'chat';
  if (!voice.on) return; // closed again in the meantime
  if (by !== 'name' && !again) { ears.begin(); float.win.tell('ear', { to: 'talk' }); }
  tellAll();
}
function finishTalk() { if (voice.on !== true) return; voice.on = 'write'; fx('sent'); earRest(); ears.finish(); tellAll(); }
function stopTalk() { ears.cancel(); voice.on = false; voice.text = voice.before = ''; earRest(); voice.by = 'key'; if (!voice.again) words.close(); tellAll(); }
// What it says it will do comes after its last word. Cut off before that, it isn't done: Claude has to know, or it thinks it was.
function notDone() { if (then) brain.news.push('You were cut off while you were speaking, so what you said you would do in that answer has NOT been done. If they still want it, ask for it again now.'); then = null; }
function hushed() { voice.by = 'key'; quiet(); const next = then; then = null; if (next) next(); } // you only don't want to hear the rest: what it was going to do still comes
// You call him or you stop him, and he is still fetching something for your last question: he lets go of it. What you said yes to goes on.
function letGo() { if (into === DOING || (driver && driver.on)) return; round++; if (!looking) return; const far = !!into; into = ''; looking = listing = false; if (far && reach) reach.stop(); }
function heard(what, data, soft) {
  if (what === 'stop') { if (driver && driver.on) driver.stop(); letGo(); if (brain.busy) brain.stop(true); notDone(); voice.by = 'key'; quiet(); tellAll(); return; }
  if (what === 'over') { // somebody spoke while it was speaking. Was that you, or did it hear itself?
    if (!voice.on && (!talking || (filler && data.sure !== false && !speaker.echo(data.text))) && brain.busy && Date.now() - brain.since < 12000 && (voice.taken || 0) < 3 && goesOn(data.text)) { // three times at most, so that a television can't keep it from answering // it had only begun to think: you weren't done yet
      const q = cutIn(() => brain.takeBack()); if (q) { voice.taken = (voice.taken || 0) + 1; wake(); return cutIn(() => startTalk(q.seen, { again: true, back: data.from, spoke: true, before: q.text })); }
    }
    if (talking === 'answer' && !voice.on && halts(data.text, speaker.told)) return heard('stop');
    // Its own echo, or only an "okay, yeah" while you listen: it goes on. "No" and "wait" do count.
    if (voice.on || talking !== 'answer' || data.sure === false || speaker.echo(data.text) || !(goesOn(data.text) || NO.test(data.text))) { float.win.tell('duck', false); return; }
    const { by } = voice; cutIn(() => { if (brain.busy) brain.stop(true); }); voice.by = by; notDone();
    wake(); voice.turns = 0; return cutIn(() => startTalk(false, { again: true, back: data.from, spoke: true }));
  }
  if (what === 'called') {
    if (driver && driver.on && !pending) { driver.stop(); if ((data.tries = (data.tries || 0) + 1) < 20) setTimeout(() => heard('called', data), 150); return; } // he lets go of your screen first, and then he listens
    if (voice.on) return;
    letGo(); cutIn(() => { if (brain.busy) brain.stop(true); }); notDone();
    wake(); does('peek'); called = 'yeah'; speaker.ready();
    return cutIn(() => startTalk(false, { by: 'name', back: data.from }));
  }
  if (!voice.on) return;
  if (what === 'partial') { if (voice.again && !voice.before && !NOTHING_MORE.test(data) && scrap(data, asking())) return; // a noise that became a word: it isn't even shown
    voice.text = join(voice.before, data); ahead(voice.text); if (!soft && unnamed(data).trim()) float.win.tell('patience', pending && settles(data) ? 800 : lesson() ? Math.max(3000, patience(data)) : patience(data)); tellWords(); return tellPanel(); }
  const { screen: seen, before: began } = voice, again = voice.again, byName = voice.by !== 'key', part = what === 'text' ? smooth(unnamed(data)) : '', said = !voice.before ? part : NOTHING_MORE.test(part) ? (/never|stop|nothing/i.test(part) ? '' : voice.before) : join(voice.before, part);
  voice.on = false; voice.text = voice.before = ''; earRest(); tellAll();
  brain.doubt = what === 'text' && said ? soft || '' : ''; // Claude judges whether those words belong to it
  if (what === 'error' && data === NEEDS) openSetup();
  if (what === 'error') { voice.by = 'key'; brain.chat.msgs.push({ role: 'error', text: data }); tellAll(); } else if (!said || (again && !pending && (NOTHING_MORE.test(said) || (!began && scrap(said, asking()))))) { voice.by = 'key'; if (said) does(/thank|nice|great|love/i.test(said) ? 'stars' : 'joy'); tellAll(); } else if (S.sendTalk || byName || again) ask({ text: said, screen: seen, spoken: true, after: again && !began && !asking() }); else if (panel.open) panel.win.tell('words', said); else { unsent = said; openPanel(); }
}
// --- A new PC: what it needs first (setup.js does it, ui/setup.js shows it) ----------------------------------------
const setUp = new SetUp(); let setup = null;
const setupNow = () => ({ ...setup.state, dark: dark(), look: { color: S.color, custom: S.custom, shape: S.shape, shades: S.wear.includes('shades'), tache: S.wear.includes('tache') } });
function toldSetup() { setUp.tell(setupNow()); if (setup.state.at === 'done' && !setup.state.busy && setUp.open) { store.write('setup.json', { done: true }); earRest(); if (S.hey) ears.listen(); } }
async function openSetup() { menu.close(); if (!setup.state.busy) await setup.look(); await setUp.show(float.display, setupNow()); }
function leaveSetup(later) { if (later && setup.state.at === 'talk') store.write('setup.json', { done: true }); setUp.close(); } // without ears it does everything else, so that is asked once
// Did it end with a question of its own? Then what you say now is the answer to that.
const asking = () => { const m = lastOf(brain.chat.msgs); return !!pending || (!!m && m.role === 'plate') || (!!m && m.role === 'claude' && /\?\W*$/.test(m.text)); };
const lesson = () => { const m = brain.chat.msgs[brain.chat.msgs.length - 1]; return !!m && m.role === 'claude' && !!(m.piece || m.hint) && asking(); }; // it asked you something to work out
const join = (a, b) => (a && b ? `${a.replace(/[.…]+\s*$/, '')} ${b}` : a || b || '');
let called = ''; // it was called and nothing more: "Yeah?", unless you are talking already

// The Copilot key (the notch passes it on): the chat, ready to type in, and with the next press it is gone. For talking there
// is its name, and a key of your own in Settings.
let doorway = null;
const called_ = () => toggle();

// --- Keys, place, menu, settings ------------------------------------------------------------------------------
function keys(on = true) {
  globalShortcut.unregisterAll(); taken = [];
  if (!on || TEST) return;
  for (const [id, act] of [['openKey', toggle], ['talkKey', () => startTalk()]]) if (S[id]) { let ok = false; try { ok = globalShortcut.register(S[id], act); } catch {} if (!ok) taken.push(id); }
}
const keyName = (k, between = ' ') => k.replace('Control', 'Ctrl').replace('Super', 'Win').split('+').join(between);
// "2 agents working right now": the first thing above him, as long as they are. A click shows you each of them.
const mates = () => { const l = crew ? crew.short().filter((h) => h.state === 'works' || h.state === 'waits') : []; return l.length ? { id: 'crew', mates: l } : null; };
const rows = () => [...(mates() ? [mates()] : []), { id: 'talk', text: 'Talk', key: keyName(S.talkKey) }, { id: 'screen', text: 'Ask about my screen' }, { id: 'part', text: 'Pick a part of my screen' }, { id: 'copied', text: 'Ask about what I copied' }, { id: 'todo', text: 'To-dos', key: tasks.on && tasks.today.length ? `${tasks.today.length} today` : '' }, ...(friends.ridge ? [{ id: 'brief', text: 'Daily brief' }] : []), ...(crew && crew.list.length && !crew.busy ? [{ id: 'crew', text: 'Agents', key: `${crew.list.length} done` }] : []), { id: 'board', text: 'Whiteboard' }, { id: 'spot', text: 'Go somewhere' }, { id: 'new', text: 'New chat' }, null, ...(news.unread.length || news.out ? [{ id: 'news', text: 'What’s new', key: news.out || news.version }] : []), { id: 'settings', text: 'Settings' }, { id: 'hide', text: hidden ? 'Show' : 'Hide' }, { id: 'restart', text: 'Restart' }, { id: 'quit', text: 'Quit' }];
// how: { hover } the pointer rests on the blob, { at } from the icon near the clock, nothing: a right-click on the blob
function showMenu(how = {}) { float.halt(); if (menu.open && !how.at && !how.hover) { menu.hover = false; menu.win.focus(); return; } menu.show(rows(), { ...how, dark: dark() }); if (!how.at) does('hop'); }
function picked(id) {
  menu.close();
  if (id === 'talk') startTalk(); else if (id === 'screen') openPanel('chat', { screen: true }); else if (id === 'part') part(); else if (id === 'copied') paste(); else if (id === 'spot') spotted(); else if (id === 'board') openBoard(); else if (id === 'todo') openTodo(); else if (id === 'brief') showBrief(); else if (id === 'crew') openPanel('crew'); else if (id === 'news') openPanel('news'); else if (id === 'new') { brain.fresh(); openPanel('chat'); } else if (id === 'settings') openPanel('settings'); else if (id === 'hide') { if (hidden || inside) showBlob(); else hideBlob(); } else if (id === 'restart') quit(true); else if (id === 'quit') quit();
}
// Things it is given to look at. They wait in the box where you write, so that you can say what you want to know.
async function give(list) { await openPanel('chat'); panel.win.tell('files', list); }
async function part() {
  await closePanel();
  const display = float.display, box = await pick(display);
  if (!box) return;
  does('peek');
  try { const shot = await eye.look(display, own_(), box); await give([{ name: 'Part of my screen', type: shot.type, data: shot.data }]); } catch (e) { log(e); does('sorry'); }
}
function paste() {
  const pic = copied.readImage(), text = copied.readText().slice(0, 200000);
  if (!pic.isEmpty()) give([{ name: 'Copied picture', type: 'image/png', data: pic.toPNG().toString('base64') }]);
  else if (text.trim()) give([{ name: 'Copied text', type: 'text/plain', text }]);
  else { does('sorry'); openPanel('chat').then(() => panel.win.tell('say', 'There is no text or picture on your clipboard. Copy something first.')); }
}
// --- Going somewhere --------------------------------------------------------------------------------------
// It looks over the edge, loses its balance and flops down the stairs (moves.js). Where you send it, it stays.
let before = null, seenOn = null, visit = 0;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const own_ = () => [float.win, panel.win, words.win, board.win, frame.win, ink.win].filter((w) => w && !w.isDestroyed()); // what it leaves out of a picture of your screen
const about = () => ({ at: float.at, before, pointer: screen.getCursorScreenPoint(), home: float.home(), r: float.r, area: float.area(), others: screen.getAllDisplays().filter((d) => d.id !== float.display.id).map((d) => d.workArea) });
function aside(text, spoken) { if (!text) return; telling = false; murmur(text); if (spoken && S.aloud !== 'off') { speaker.fresh(); talking = 'aside'; speaker.say(text); tellFloat(); } }
async function travel(to) { // true: it got there
  clearTimeout(visit); await closePanel(); menu.close(); words.close(); wake();
  if (still()) { float.place(to); return true; }
  does('teeter', { x: to.x - float.at.x, y: to.y - float.at.y }); await wait(430);
  if (hold || panel.open) return false;
  await float.flop(to, S.color === 'custom' ? S.custom : BLOB_COLORS[S.color] || BLOB_COLORS.blue);
  return !hold && Math.hypot(float.at.x - to.x, float.at.y - to.y) < 3;
}
async function goTo(to, spoken) {
  if (voice.by === 'name' || voice.by === 'talk') voice.by = 'key';
  if (Math.hypot(to.x - float.at.x, to.y - float.at.y) < 24) { does('hop'); aside(say('already', tongue) || line(S.character, 'already'), spoken); return; }
  const from = { ...float.at };
  if (!(await travel(to))) return;
  before = from; store.set('at', { ...float.at }); does('flopped'); aside(say('there', tongue) || line(S.character, 'there'), spoken);
}
// Claude found it on the picture of your screen: it goes and stands beside it, looks at it, and goes home after a while.
async function pointAt(p, box = null) {
  about_ = p; wordsWas = ''; setTimeout(() => { if (about_ === p) about_ = null; }, 60000);
  const to = box ? moves.around(box, float.at, float.r, float.area(p)) : moves.beside(p, float.at, float.r, float.area(p));
  if (Math.hypot(to.x - float.at.x, to.y - float.at.y) > 30 && !(await travel(to))) return;
  does('point', { x: p.x - float.at.x, y: p.y - float.at.y }); telling = true; wordsWas = ''; tellAll(); if (board.open) onBoard();
  const home = () => { visit = setTimeout(() => { if (hold) return; if (panel.open || board.open || voice.on || talking || brain.busy || menu.open) return home(); float.walk(S.at || float.home()); }, 40000); };
  clearTimeout(visit); home();
}
// It draws on the screen itself: a ring, a line, an arrow (point.js), and stands beside it. The drawing goes along when you scroll the page
// (ui/ink.js). Can't it see the screen for that, then it goes when you click, scroll or type, because what is under it may have moved.
const ink = new Ink(), watching = { idle: () => (TEST ? 99 : powerMonitor.getSystemIdleTime()), pointer: () => screen.getCursorScreenPoint() }; let inked = 0, stale = false, inkWatch = 0;
let blind = false, inkAt = 0; // blind: it can't follow the page here
function wipeInk() { clearInterval(inkWatch); clearTimeout(inkAt); inked = 0; ink.wipe(); }
function mark_(k) {
  if (stale || (driver && driver.on)) return; const on = { ...seenOn }, s = onSheet(k, on, on.pic), aloud_ = loudly(); if (!s) return; const p = spotOf(s);
  ink.draw(screen.getDisplayMatching(on), s, S.color === 'custom' ? S.custom : BLOB_COLORS[S.color] || BLOB_COLORS.blue, aloud_ && inked > 0, on.data ? 'data:image/jpeg;base64,' + on.data : '', on.source); inked++;
  if (aloud_ || inked === 1) pointAt({ x: on.x + p.x, y: on.y + p.y }, s.how === 'arrow' ? null : { x: on.x + s.x1, y: on.y + s.y1, width: s.x2 - s.x1, height: s.y2 - s.y1 });
  const look = new Still(watching); let last = Date.now(); clearInterval(inkWatch);
  inkWatch = setInterval(() => { if (talking || brain.busy) last = Date.now(); if (look.look() && (blind || !on.source)) { stale = true; wipeInk(); } else if (Date.now() - last > 60000) wipeInk(); }, 150);
}
// The page has been scrolled and lies still again: it goes and stands beside the thing where that is now.
function inkMoved(o) {
  if (!o || !o.last || !Array.isArray(o.at) || !o.at.every(Number.isFinite) || !inked || !seenOn) return; clearTimeout(inkAt); if (!o.seen) return;
  const { x, y } = seenOn, [x1, y1, x2, y2] = o.at, box = { x: x + Math.min(x1, x2), y: y + Math.min(y1, y2), width: Math.abs(x2 - x1), height: Math.abs(y2 - y1) }; inkAt = setTimeout(() => { if (hold || panel.open || !ink.on || float.walks) return; const mid = { x: box.x + box.width / 2, y: box.y + box.height / 2 }, to = moves.around(box, float.at, float.r, float.area(mid)); about_ = mid; if (Math.hypot(to.x - float.at.x, to.y - float.at.y) > 40) float.walk(to); }, 350);
}
async function spotted() { // you show it where
  await closePanel();
  const { bounds: b } = float.display, c = screen.getCursorScreenPoint(), p = await pick(float.display, { x: c.x - b.x, y: c.y - b.y, d: float.d });
  if (p) { const to = { x: b.x + p.x, y: b.y + p.y }; goTo(places.inside(to, float.r, float.area(to))); }
}

// A timer is done. It jumps until you look at it, and says what it was for.
let ringing = 0; const rung = new Map(); // what it rang for, and when: a task it wrote down itself has a timer too, and is said once
// A task from your list is due. It may be one you made on your phone.
function dueNow() { for (const t of tasks.ringing()) { const near = (at) => Math.abs(at - t.due) < 90000; if (clock.list.some((c) => c.text === t.title && near(c.at)) || near(rung.get(t.title) || 0)) continue; ring({ at: +t.due, text: t.title }, Date.now() - t.due > 90000); } }
function ring(t, late) {
  rung.set(t.text, t.at || Date.now()); if (rung.size > 60) rung.delete(rung.keys().next().value);
  if (locked) { missed.push(t); return; }
  if (hidden || inside) showBlob();
  wake(); clearInterval(ringing);
  rings = Date.now() + 45000;
  const from = Date.now(), text = late ? `${new Date(t.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}: ${t.text}` : t.text;
  const jump = () => { const c = screen.getCursorScreenPoint(); if (Date.now() - from > 45000 || (Date.now() - from > 2500 && Math.hypot(c.x - float.at.x, c.y - float.at.y) < 90)) { clearInterval(ringing); rings = 0; return; } does('ring'); };
  jump(); does('chime'); ringing = setInterval(jump, 1500);
  lastAt = Date.now(); brain.chat.msgs.push({ role: 'bell', text }); telling = true; tellAll();
  if (S.aloud !== 'off' && !voice.on && !brain.busy) setTimeout(() => { if (voice.on || talking) return; speaker.fresh(); talking = 'bell'; speaker.say(text); tellFloat(); }, 2100);
}
function login() { if (app.isPackaged) app.setLoginItemSettings({ openAtLogin: S.login, path: process.execPath }); }
function changed(name) {
  if (name === 'size') { float.size(S.size); }
  if (name === 'openKey' || name === 'talkKey') keys();
  if (name === 'login') login();
  if (name === 'hey') { if (!voice.on) earRest(); if (S.hey) ears.listen(); else ears.rest(); }
  if (name === 'who') { quiet(); talking = 'clip'; if (!speaker.clip('hello')) talking = ''; else spokeAll(); }
  if (name === 'roam') roam();
  if ((name === 'panel' || name === 'size') && panel.open) { spot = panel.spot(S.panel); tellAll(); panel.place(); }
  tellAll();
}
const START = '# Your notes for Blob\n\n> Write how it should help you: your subjects, your level, how you like things explained. Lines that start with > are\n> only for you: Blob does not read them. Save the file, and the next question uses it.\n\n';
const notes = () => { try { return fs.readFileSync(notesFile, 'utf8').split('\n').filter((l) => !/^\s*>/.test(l) && l.trim() !== '# Your notes for Blob').join('\n').trim().slice(0, 8000); } catch { return ''; } };

// --- What the pages say ------------------------------------------------------------------------------------------
let hold = null, micTrouble = '', petted = 0;
const over = () => { const c = screen.getCursorScreenPoint(); return Math.hypot(c.x - float.at.x, c.y - float.at.y) < float.r + 8; };
const FROM = {
  words: { spots: (list) => words.has(list), copy: (t) => FROM.panel.copy(t), chip: (i) => chip(Number(i)) }, // the bubbles: where they are, and what you want to copy out of them
  float: {
    near: () => { wake(); if (!float.asked) float.halt(); setTimeout(() => { if (over() && !hold && !inside) { panel.need(); rest(); } }, 220); }, // the pointer stays: get the panel ready
    rest: () => { if (S.hover && !hidden && !inside && !float.walks && over() && !hold && !panel.open && !menu.open && !voice.on) showMenu({ hover: true }); },
    petted: () => { wake(); menu.close(); if (Date.now() - petted > 9000) { petted = Date.now(); if (Math.random() < 0.6) speakUp('pet'); } },
    dizzy: () => speakUp('dizzy'),
    fed: ({ list, tooBig }) => { wake(); if (Array.isArray(list) && list.length) give(list); else if (tooBig) { does('fed'); speakUp('full', `${line(S.character, 'full')} 20 MB at most.`); } },
    spoken: () => spoken(), cue: (id) => { if (!Number.isFinite(id)) return; upTo(id); const t = speaker.lines.get(id); if (t && t !== sentence) { sentence = t; tellWords(); } },
    click: () => { wake(); menu.close(); if (talking === 'answer' || talking === 'bell') return hushed(); if (voice.on === true) finishTalk(); else toggle(); },
    menu: () => { wake(); showMenu(); },
    grab: (d) => { wake(); const c = screen.getCursorScreenPoint(); menu.close(); words.close(); clearTimeout(visit); float.halt(); clearInterval(float.glide); float.landing = null; hold = { x: c.x - d.dx - float.at.x, y: c.y - d.dy - float.at.y, open: panel.open, view }; if (panel.open) closePanel(); },
    drag: () => { if (hold) { const c = screen.getCursorScreenPoint(); float.move({ x: c.x - hold.x, y: c.y - hold.y }); } },
    drop: async (v) => { if (!hold) return; const h = hold; hold = null; await float.land(v.vx, v.vy); does('land', { x: float.side }); store.set('at', float.at); if (h.open) openPanel(h.view); },
    mic: (m) => { if (m.dead) return log('the microphone gave no sound at all: opened again, the simple way'); if (m.echo && m.echo !== echoWas) { echoWas = m.echo; log(`microphone open, taking out ${m.echo === 'all' ? 'everything this PC plays' : m.echo === 'true' ? 'its own voice' : 'nothing'}`); } if (!voice.on) { micTrouble = m.error || ''; if (m.error) does('sorry'); tellPanel(); return; } if (m.error) { ears.cancel(); heard('error', m.error); } else { voice.ready = true; if (called && !m.talking && !talking) { talking = 'clip'; if (speaker.clip(called)) spokeAll(); else talking = ''; } called = ''; tellPanel(); } },
    sound: (b) => { if (typeof b === 'string') ears.sound(b); },
    icon: (list) => { if (!tray || !Array.isArray(list)) return; const pic = nativeImage.createEmpty(); for (const { size, url } of list) if (/^data:image\/png;base64,/.test(url)) pic.addRepresentation({ scaleFactor: size / 16, width: size, height: size, dataURL: url }); if (!pic.isEmpty()) tray.setImage(pic); }, // the tray wears the same colour and shape
    level: (v) => { if (voice.on === true && panel.win && !panel.win.isDestroyed()) panel.win.tell('loud', Number(v) || 0); },
    quiet: (q) => { if (voice.on !== true) return; if (q.spoke || unnamed(voice.text).trim()) finishTalk(); else stopTalk(); },
    lost: (o) => log(new Error(`Windows took the pointer away while it was held: ${JSON.stringify(o)}`)), // a pull that ends by itself
    bit: ({ data, from, last, sure, began, soft }) => { if ((S.hey || talking) && !voice.on && typeof data === 'string') ears.maybe(data, from, (!!talking || brain.busy) && !soft, last, { sure, began }); },
  },
  panel: {
    ask: (q) => { voice.by = 'key'; ask({ ...q, spoken: false }); }, stop: () => { quiet(); if (driver && driver.on) return driver.stop(); letGo(); if (brain.busy) brain.stop(); else tellAll(); }, again: () => { quiet(); brain.again(); }, new: () => { quiet(); brain.fresh(); view = 'chat'; brain.warm(); tellAll(); },
    view: (v) => { if (v === 'brief') return void showBrief(); if (v === 'mail' && !post) return void showMail(); if (v === 'mail') { lit = 0; view = v; return tellPanel(); } if (['chat', 'past', 'settings', 'todo', 'news', 'crew'].includes(v)) { view = v; if (v === 'todo') tasks.load(); if (v === 'news') news.read(); tellPanel(); } },
    'mail-open': (id) => openMail(String(id)), 'mail-help': (id) => answerMail(String(id)), 'mail-again': () => showMail().then((ok) => { if (!ok) { trouble = 'Gmail didn’t answer. Try again in a moment.'; tellPanel(); } }), 'mail-read': () => (talking || voice.on || brain.busy ? (quiet(), brain.stop(), voice.on && stopTalk(), tellAll()) : (voice.by = 'key', ask({ text: 'Go through this list with me: what is important, and what needs an answer?', spoken: true, mail: true }))), 'mail-talk': () => { if (voice.on === true) return finishTalk(); if (brain.busy) return; quiet(); startTalk(false, { by: 'chat' }); },
    'brief-tick': (id) => tickBrief(String(id)), 'brief-help': (id) => helpWith(String(id)), 'brief-again': () => showBrief(), 'brief-read': () => (talking || voice.on || brain.busy ? (quiet(), brain.stop(), voice.on && stopTalk(), tellAll()) : (voice.by = 'key', showBrief({ read: true }))), 'brief-talk': () => { if (voice.on === true) return finishTalk(); if (brain.busy) return; quiet(); startTalk(false, { by: 'chat' }); },
    'todo-again': () => tasks.load(true), 'todo-tick': (id) => { const n = tasks.going.size; tasks.tick(String(id)); if (tasks.going.size > n) does('joy'); },
    'todo-add': (t) => { const w = String(t || '').trim().slice(0, 200); if (w) tasks.add(whenOf(w)).then(() => does('gulp', toBox()), (e) => { tasks.error = `“${w}” isn’t on it yet. ${e.message}`; tellPanel(); }); },
    open: (id) => { const c = store.chats.find((x) => x.id === id); if (c) { lastAt = Date.now(); brain.open(c); view = 'chat'; tellAll(); } },
    forget: (id) => { store.forget(String(id || '')); if (!id || id === brain.chat.id) brain.fresh(); tellPanel(); },
    close: () => { quiet(); closePanel(); }, hush: () => hushed(), part: () => part(), board: async (t) => { if (typeof t !== 'string') return; await onBoard(); board.win.tell('wipe'); board.draw(t.slice(0, 12000).split('\n').filter((r) => r.trim()).map((r) => { const w = wish(r); if (w && w.kind === 'link') brain.found.add(plainUrl(w.what)); return shelf(r); }).filter(Boolean)); }, 'timer-drop': (id) => clock.drop(id), unsent: (t) => { unsent = String(t || '').slice(0, 30000); },
    copy: (t) => { const last = brain.chat.msgs.filter((m) => m.role === 'claude').pop(); const text = typeof t === 'string' ? t : last && last.text; if (text) copied.writeText(text); },
    link: (u) => { if ((/^https?:\/\//i.test(u) || isOurs(u)) && !TEST) shell.openExternal(u); },
    tall: (h) => { if (Number.isFinite(h)) panel.shape(h); },
    agree: (o) => { if (pending && o && o.id === pending.id) { quiet(); agree(!!o.yes, !!o.draft); } }, 'mail-edit': (o) => rewriteMail(o),
    'talk-near': () => ears.ready(), talk: (o) => startTalk(o && o.screen), 'talk-cancel': () => stopTalk(), 'talk-screen': (v) => { voice.screen = !!v; },
    set: (o) => { if (o && store.set(o.name, o.value)) changed(o.name); },
    'keys-off': () => keys(false), 'keys-on': () => { keys(); tellPanel(); },
    notes: () => { if (!fs.existsSync(notesFile)) fs.writeFileSync(notesFile, START); if (!TEST) shell.openPath(notesFile); },
    home: async () => { const was = view; await closePanel(); await float.land(0, 0, float.home()); store.set('at', float.at); openPanel(was); },
    quit: () => quit(), restart: () => quit(true), setup: () => openSetup(),
    typing: (text) => { does('type', toBox()); ahead(String(text || '').slice(0, 2000)); },
    'crew-stop': (id) => crew.stop(String(id)), 'crew-drop': (id) => crew.drop(String(id)), 'crew-again': (id) => crew.again(String(id)), 'crew-open': (id) => openFile(crew.find(String(id))), 'crew-folder': (id) => openFile(crew.find(String(id)), true), 'crew-talk': (id) => { const h = crew.find(String(id)); if (h) talkOf(h); },
    'crew-do': (id) => { const h = crew.find(String(id)), job = h && h.does; if (!job) return; delete h.does; crew.save(); talkOf(h); work(job); },
    plate: (o) => { if (plate && o && o.id === plate.id) take(Array.isArray(o.list) ? o.list.filter((i) => Number.isInteger(i) && i >= 0 && i < plate.cards.length) : []); },
  },
  menu: { pick: (id) => picked(id) },
  board: {
    // Kept by you: a window of Windows asks where. The page, or the 3D model for a printer.
    save: async (o) => {
      const kind = o && o.kind === 'stl' ? 'stl' : 'docx', name = String((o && o.name) || '').replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'From the whiteboard'; let data = null;
      try { data = kind === 'stl' ? Buffer.from(o.data) : word(o.data.slice(0, 3000).map(([k, p]) => [String(k), p.slice(0, 400).map(([t, b, i]) => [String(t), !!b, !!i])])); } catch (e) { return log(e); } if (!data.length || data.length > 60e6) return;
      const to = TEST ? process.env.OUT && path.join(process.env.OUT, `${name}.${kind}`) : (await dialog.showSaveDialog(board.win, { defaultPath: path.join(app.getPath('documents'), `${name}.${kind}`), filters: [kind === 'stl' ? { name: '3D model', extensions: ['stl'] } : { name: 'Word document', extensions: ['docx'] }] })).filePath; if (!to) return;
      try { fs.writeFileSync(to, data); does('gulp', { x: 0, y: 40 }); aside('Saved.'); } catch (e) { log(e); aside('It could not be saved there.'); }
    },
    'copy-page': (o) => { if (o && typeof o.text === 'string' && !TEST) clipboard.write({ text: o.text.slice(0, 200000), html: String(o.html || '').slice(0, 400000) }); }, 'go-on': (o) => { if (o && (o.kind === '3d' || o.kind === 'doc') && typeof o.what === 'string') toClaude({ kind: o.kind, what: o.what.slice(0, 8000) }); },
    close: () => { board.close(); saidWas = ''; tellAll(); }, tall: (h) => { if (Number.isFinite(h)) board.shape(Math.max(60, Math.min(2000, h))); },
    grab: () => { wake(); clearTimeout(visit); board.grab(screen.getCursorScreenPoint()); }, drag: () => board.drag(screen.getCursorScreenPoint()), drop: async () => { await board.drop(screen.getCursorScreenPoint()); store.set('at', { ...float.at }); }, mine: (n) => { board.mine = Number(n) || 0; board.told = board.mine ? board.told : 0; },
    ask: async () => { const data = await board.picture(); board.told = board.mine; give([{ name: 'Whiteboard', type: 'image/jpeg', data }]); },
    tile: (o) => tile(o), copy: (o) => { const it = o && shown.get(o.id), p = it && it.places && it.places.list[o.n - 1]; if (p && p.phone && !TEST) clipboard.writeText(p.phone); }, spot: (o) => { const it = o && shown.get(o.id), p = it && it.places && it.places.list[o.n - 1], u = p && (o.site ? p.site : mapLink(p, it.places.where)); if (u && !TEST) shell.openExternal(u); },
    turn: (o) => { if (o && Number.isFinite(o.id)) turn(o.id, o.by < 0 ? -1 : 1).catch(() => {}); }, large: (id) => { if (Number.isFinite(id)) enlarge(id); }, go: (id) => { const it = shown.get(id), u = it && (it.url || (it.list && it.list[it.at] && it.list[it.at].page)); if (u && /^https?:\/\//i.test(u) && !TEST) shell.openExternal(u); },
    drew: (p) => { const b = board.win.getBounds(); does(p.look ? 'look' : 'type', { x: b.x + p.x - float.at.x, y: b.y + p.y - float.at.y }); }, // it watches what it draws
  },
  setup: { go: () => setup.go(), stop: () => setup.stop(), later: () => leaveSetup(true), close: () => leaveSetup(false) },
  large: { close: () => large.close(), page: () => { if (large.page && !TEST) shell.openExternal(large.page); large.close(); } },
  ink: { 'ink-at': (o) => inkMoved(o), 'ink-lost': () => { stale = true; wipeInk(); }, 'ink-blind': (why) => { blind = true; log('the drawing can’t follow the page: ' + why); } },
  pick: { picked: (b) => pick.win.picked(b && ['x', 'y', 'width', 'height'].every((k) => Number.isFinite(b[k]) && b[k] >= 0) ? b : null) },
};
ipcMain.on('blob', (e, what, data) => {
  const who = [['float', float && float.win], ['panel', panel && panel.win], ['menu', menu && menu.win], ['words', words && words.win], ['board', board && board.win], ['large', large.win], ['setup', setUp.win], ['pick', pick.win], ['ink', ink.win]].find(([, w]) => w && !w.isDestroyed() && w.webContents === e.sender);
  if (e.senderFrame !== e.sender.mainFrame) return;
  if (what === 'ready') { const w = BrowserWindow.fromWebContents(e.sender); if (w && w.isReady) w.isReady(); return; }
  if (!who) return; // only our own pages
  if (who[0] !== 'ink') active = Date.now(); // that one speaks when the page moves, not when you do something with Blob
  const act = Object.hasOwn(FROM[who[0]], what) && FROM[who[0]][what];
  if (act) act(data);
});

// Its eyes follow the pointer when that is near, and it dozes off when nobody has been for a while.
// It looks ten times a second when the pointer is near, less when it is far, and not at all while the PC is locked.
let lastSeen = '';
function watch() {
  if (inside && !diving && float.win.isVisible()) float.win.hide(); // something showed its window while it is away: that would be a picture of it, not itself
  setTimeout(watch, locked || hidden || inside ? 1500 : look() < 700 ? 100 : 300);
}
function look() {
  const c = screen.getCursorScreenPoint(), x = c.x - float.at.x, y = c.y - float.at.y, far = Math.hypot(x, y), near = far < 420 && !hold, now = near ? `${x},${y}` : '';
  menu.watch(c); words.watch(c);
  if (far < 130 && float.walks && !float.asked) float.halt(); // you reach for it: it waits for you
  if (now !== lastSeen && !asleep && !float.asked) { lastSeen = now; float.win.tell('gaze', near ? { x, y } : null); }
  const away = powerMonitor.getSystemIdleTime();
  if (asleep && away < 2) { wake(); greet(); } else if (!asleep && away > SLEEPY && !panel.open && mood() === 'rest') { asleep = true; tellFloat(); }
  return far;
}
// Now and then it gets up and goes somewhere, never far from where you put it (S.at). Not while you do something with it,
// while your pointer is near, or while you only watch or read: then your hands have been still for a minute.
let roaming = 0;
function roam() {
  clearTimeout(roaming);
  if (S.roam === 'off') { if (!hold && !panel.open && !menu.open && !board.open) { float.halt(); float.land(0, 0, S.at || float.home()); } return; }
  const [least, most, reach, far] = S.roam === 'lots' ? [9, 24, 420, true] : [25, 70, 190, false];
  roaming = setTimeout(() => {
    const c = screen.getCursorScreenPoint();
    if (!locked && !hidden && !inside && !asleep && !hold && !panel.open && !board.open && !menu.open && !words.open && !float.walks && !voice.on && !talking && !still() && mood() === 'rest' && powerMonitor.getSystemIdleTime() < 60 && Math.hypot(c.x - float.at.x, c.y - float.at.y) > 230) {
      const to = moves.stroll(float.at, S.at || float.home(), float.r, float.area(S.at || undefined), reach, far);
      does('look', { x: (to.x - float.at.x) * 2, y: (to.y - float.at.y) * 2 });
      setTimeout(() => { if (!hold && !panel.open && !menu.open && !voice.on) float.walk(to); }, 420);
    }
    roam();
  }, (least + Math.random() * (most - least)) * 1000);
}
const still = () => systemPreferences.getAnimationSettings().prefersReducedMotion; // Windows is set to show less movement

app.whenReady().then(async () => {
  const own = (wc) => !!wc && !!float && !float.win.isDestroyed() && wc === float.win.webContents, inks = (wc) => !!wc && !!ink.win && !ink.win.isDestroyed() && wc === ink.win.webContents;
  session.defaultSession.setPermissionRequestHandler((wc, what, answer) => answer(what === 'media' && (own(wc) || inks(wc)))); // the microphone, for the blob; the screen, for the sheet it draws on while there is a drawing; and nothing else
  session.defaultSession.setPermissionCheckHandler((wc, what) => what === 'media' && (own(wc) || inks(wc)));

  clock = new Clock({ store, ring, tell: () => tellAll() });
  tasks = new Tasks({ errand: new Errand({ store, program: TEST ? () => { throw new Error('a test never calls Todoist'); } : program, planOnly: () => S.plan }), store, tell: () => { if (float) tellPanel(); } }); if (!TEST) setTimeout(() => tasks.load(), 15000);
  const left = () => `${tasks.on ? 'Todoist is connected. ' : 'Todoist is not connected. '}` + ((inNotch.length || clock.list.length) ? `Timers running: ${[...inNotch.map((t) => ({ at: t.endsAt, text: `${t.label}${t.paused ? ' (paused)' : ''}` })), ...clock.list].map((t) => `${new Date(t.at).toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' })} ${t.text}`).join('; ')}.` : 'No timers are running.');
  Object.assign(friends, store.read('friends.json') || {}, { french: FRENCH }); if (pipes) setTimeout(() => lookTimers().catch(() => {}), 4000);
  brain = new Brain({ settings: () => S, friends: () => friends, notes, timers: left, accounts: () => (S.accounts && reach ? reach.all : []), tell: (w, x) => told(w, x) });
  had = keepHad(store.read('suggested.json')); crew = new Crew({ store, program: TEST && !process.env.REAL ? () => { throw new Error('a test'); } : program, settings: () => S, look: (n, what) => reach.look(n, what), called: (n) => (reach && reach.called(n)) || n, tabs: openTabs, make: makePage, tell: crewTold });
  reach = new Reach({ store, program: TEST && !process.env.REAL ? () => { throw new Error('a test'); } : program, planOnly: () => S.plan }); const yours = () => (TEST ? Object.fromEntries((process.env.BLOB_FILES ? ['Desktop', 'Documents', 'Downloads'] : []).map((n) => [n, path.join(process.env.BLOB_FILES, n)])) : Object.fromEntries(['desktop', 'documents', 'downloads', 'pictures', 'music', 'videos'].map((n) => { try { return [n[0].toUpperCase() + n.slice(1), app.getPath(n)]; } catch { return null; } }).filter(Boolean)));
  two = makeDrivers((o) => reach.run(o)); driver = two.his;
  files = new Files({ places: yours, talk: (o) => reach.run(o), store, bin: (p) => { if (TEST) throw new Error('a test'); return shell.trashItem(p); }, open: (p) => (TEST ? '' : shell.openPath(p)) }); if (!TEST && S.accounts) setTimeout(() => reach.learn().catch(() => {}), 25000);
  ears = new Ears({ settings: () => S, tell: heard, log });
  setup = new Setup({ program, plan: () => S.plan, tell: toldSetup, ...(TEST ? { start: () => { throw new Error('a test installs nothing'); } } : null) });
  speaker = new Voice({ settings: () => S, tell: said });
  float = new Float(S.size, S.at); panel = new Panel(float); menu = new Menu(float); words = new Words(float); board = new Board(float);
  await float.win.ready;
  tellFloat(); if (pipes) { full.run(); await Promise.race([full.first, wait(1500)]); } // is a game on? Then it doesn't show itself
  if (filled()) inside = true; else float.win.showInactive();
  keys(); login(); earRest(); if (S.hey) ears.listen();
  if (pipes) doorway = door(TEST ? pipes + '-door' : 'blob-assistant', { talk: (m) => { if (voice.on !== true) { if (brain.busy) brain.stop(true); quiet(); } startTalk(false, { by: m && m.about ? 'chat' : 'key' }); }, open: (m) => (m && (m.view === 'past' || m.view === 'crew') ? openPanel(m.view) : called_()), stop: (id) => { if (crew) crew.stop(id); }, ask: (text, spoken) => { if (brain.busy || voice.on) return does('sorry'); if (hidden || inside) showBlob(); wake(); freshen(); quiet(); voice.by = 'key'; if (!panel.open) telling = true; does('hop'); ask({ text, spoken }); } });
  if (process.argv.includes('--open')) setTimeout(openPanel, 400);
  if (!TEST && !store.read('setup.json')) setTimeout(() => setup.look().then((at) => (at === 'done' ? store.write('setup.json', { done: true }) : openSetup())).catch(() => {}), 2500); // once: a PC that has everything isn't asked again
  if (toRidge) { const call = () => { if (S.ridge && !toRidge.link) toRidge.open(); }; call(); setInterval(call, 4000); }
  watch(); roam(); clock.start(); setInterval(minute, 60000); setInterval(dueNow, 10000); if (!TEST) setTimeout(tellNews, 14000);
  const lock = (on) => { locked = on; if (on) { if (driver) driver.stop(); quiet(); menu.close(); words.close(); } if (on && voice.on) stopTalk(); else if (!voice.on) earRest(); float.win.tell('still', on); };
  const unlocked = () => { lock(false); wake(); setTimeout(() => { greet(); for (const t of missed.splice(0)) ring(t, true); }, 700); };
  let open_ = 0; // Windows doesn't always say that you are back, and then he would stay deaf. So he looks for himself, and has to see it twice
  setInterval(() => {
    if (locked && !TEST) { open_ = powerMonitor.getSystemIdleTime() < 12 && ['active', 'idle'].includes(powerMonitor.getSystemIdleState(60)) ? open_ + 1 : 0; if (open_ > 1) { open_ = 0; log('unlocked, and Windows did not say so'); unlocked(); } return; }
    open_ = 0; if (!voice.on && !talking && !setUp.open) earRest(); // whatever closed the microphone: open it again
  }, 10000);
  powerMonitor.on('resume', () => { if (!voice.on && !locked) { float.win.tell('ear', { to: 'off' }); earRest(); } });
  powerMonitor.on('lock-screen', () => lock(true)); powerMonitor.on('unlock-screen', () => { if (locked) unlocked(); });
  nativeTheme.on('updated', () => tellPanel());
  for (const what of ['display-metrics-changed', 'display-removed', 'display-added']) screen.on(what, () => { if (!hold) { float.place(float.at); if (panel.open) { spot = panel.spot(S.panel); tellPanel(); panel.place(); } } });
  app.on('second-instance', (e, args) => { if (args.includes('--quit')) app.quit(); else openPanel(); }); // --quit: the installer, before it puts a new one in its place
  float.win.webContents.on('render-process-gone', () => { floatWas = ''; float.win.reload(); float.win.ready = new Promise((done) => { float.win.isReady = done; }); float.win.ready.then(() => { tellFloat(); earRest(); }); });
  if (!TEST) {
    tray = new Tray(nativeImage.createFromPath(path.join(__dirname, '..', 'assets', 'blob.ico')));
    tray.setToolTip('Blob'); tray.on('click', toggle); tray.on('right-click', () => showMenu({ at: screen.getCursorScreenPoint() }));
  } else if (process.env.BLOB_SCENE) require(process.env.BLOB_SCENE)({ setUp, openSetup, getSetup: () => setup, offer, hands, apps, frame, ink, watching, see: (b) => { seenOn = { pic: { width: 1000, height: 1000 }, ...b }; }, getDriver: (yours) => (yours ? two.yours : two.his), pointer, sight, large, library, nearby, getReach: () => reach, getFiles: () => files, getCrew: () => crew, words, bubbles: () => { telling = true; tellWords(); }, app, store, S, float, panel, menu, words, board, act, marks, openBoard, ask, speakUp, startTalk, goTo, pointAt, brain, ears, speaker, clock, tasks, voice, FROM, ring, roam, heard, full, state: () => ({ talking, asleep, looking, by: voice.by, inside, hidden, diving, held: !!hold, free: free() }), tells: () => { telling = true; }, openPanel, news, tellNews, picked, rows, closePanel, showMenu, changed, tellAll, screen, BrowserWindow });
});
app.on('window-all-closed', () => {}); // it stays in the tray
let sent = false; app.on('before-quit', (e) => { if (crew) crew.end(); if (sent || !tasks || !tasks.going.size) return; e.preventDefault(); sent = true; Promise.race([tasks.flush(), wait(3000)]).finally(() => app.quit()); });
app.on('will-quit', () => { if (doorway) doorway.close(); if (toRidge) toRidge.close(); globalShortcut.unregisterAll(); if (brain) brain.end(); if (ears) ears.end(); full.end(); if (speaker) speaker.end(); if (driver) driver.stop(); hands.end(); });
