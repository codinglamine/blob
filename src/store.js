// What Blob remembers: your settings and your chats, in two small files in %APPDATA%\Blob. Pictures of your screen are
// never in there: they are only ever sent, not kept.
const fs = require('fs');
const path = require('path');

const COLORS = ['blue', 'teal', 'green', 'yellow', 'red', 'pink', 'purple', 'grey', 'custom'];
const SHAPES = ['drop', 'pebble', 'bean', 'puddle', 'clover', 'flower'];
const WEAR = ['beret', 'bow', 'glasses', 'phones', 'shades', 'tache'];
const one = (...list) => (v) => list.includes(v);
const PEOPLE = Object.keys(require('./voice').PEOPLE);
const yes = (v) => typeof v === 'boolean';
const key = (v) => v === '' || (typeof v === 'string' && v.length < 40 && /^((Control|Alt|Shift|Super)\+)+[A-Za-z0-9]+$/.test(v));

// Every setting: what it starts as, and what it may be. Anything else is turned down.
const RULES = {
  color: ['blue', one(...COLORS)],
  custom: ['#ff9f6b', (v) => /^#[0-9a-f]{6}$/i.test(v)],
  shape: ['drop', one(...SHAPES)],
  wear: [[], (v) => Array.isArray(v) && v.length <= WEAR.length && v.every((w, i) => WEAR.includes(w) && v.indexOf(w) === i) && !(v.includes('glasses') && v.includes('shades'))], // as many as you like, but one thing on its eyes
  dress: [true, yes], // it puts something on for what it is doing: glasses to read, headphones to listen, a nightcap to sleep
  character: ['sunny', one('sunny', 'cheeky', 'calm')],
  chatty: [true, yes], // now and then it says something by itself, in its bubble
  suggest: [true, yes], // it suggests something now and then, and what you could say next (nudge.js)
  helpers: [true, yes], // it may send helpers off for longer jobs (crew.js)
  size: ['m', one('s', 'm', 'l')],
  theme: ['system', one('system', 'light', 'dark')],
  button: ['plain', one('plain', 'blob')], // the send button: black or white, or the blob's own colour
  panel: ['m', one('m', 'l')],
  model: ['balanced', one('quick', 'balanced', 'best')],
  plan: [false, yes], // never an API key that is set on this PC
  hints: [true, yes],
  steps: [true, yes], // it explains one small piece at a time, and asks something after each
  sendTalk: [true, yes],
  aloud: ['talk', one('off', 'talk', 'always')], // when it answers out loud: never, when you spoke to it, always
  who: ['michael', one(...PEOPLE)], // whose voice it has
  french: ['own', one('own', 'windows')], // its voice in French: its own, which is heavy, or the one Windows has
  accounts: [true, yes], // it may look into the accounts you connected to Claude; writing there always asks
  here: [true, yes], // "near me": it asks Windows where this PC is, only when you want something near you
  hands: [true, yes], // it may use your screen when you ask it to: mouse and keyboard, step by step (driver.js)
  files: [true, yes], // it may look up and arrange your files; every change asks first
  calendar: [true, yes], // your calendar goes along with a question about your day
  sounds: [true, yes], // small drops: it listens, it got it, it thinks
  hey: [false, yes],
  goOn: [true, yes], // after "hey Blob" it listens again when it has answered
  roam: ['some', one('off', 'some', 'lots')],
  ridge: [true, yes], // in Ridge it is the side panel
  hover: [true, yes], // its menu opens when the pointer rests on it
  openKey: ['Control+Alt+B', key],
  talkKey: ['Control+Alt+T', key],
  login: [true, yes],
  updates: [true, yes], // once a day it asks GitHub whether there is a newer version
  at: [null, (v) => !!v && Number.isFinite(v.x) && Number.isFinite(v.y)], // where it floats
};
const KEEP = 60; // chats

class Store {
  constructor(dir) {
    this.dir = dir;
    fs.mkdirSync(dir, { recursive: true });
    this.settings = {};
    const was = this.read('settings.json') || {};
    if (typeof was.aloud === 'boolean') was.aloud = was.aloud ? 'always' : 'talk'; // these two used to be switches
    if (was.model && !('plan' in was)) was.plan = true; // until 1.6 it was always so
    if (was.shades === true && !was.wear) was.wear = 'shades';
    if (typeof was.wear === 'string') was.wear = was.wear === 'none' ? [] : [was.wear]; // until 1.16 it wore one thing
    for (const [name, [start, good]] of Object.entries(RULES)) this.settings[name] = name in was && good(was[name]) ? was[name] : start;
    const chats = this.read('chats.json');
    this.chats = (Array.isArray(chats) ? chats : []).filter((c) => c && c.id && Array.isArray(c.msgs) && c.msgs.length);
    for (const c of this.chats) c.msgs = c.msgs.filter((m) => m && (typeof m.text === 'string' || (m.role === 'plate' && Array.isArray(m.cards)))); // until 1.19.0 cards were kept without what was on them
  }
  read(name) { try { return JSON.parse(fs.readFileSync(path.join(this.dir, name), 'utf8')); } catch { return null; } }
  // Written beside it first and then put in its place, so a power cut can't leave half a file.
  write(name, data) {
    const file = path.join(this.dir, name);
    try { fs.writeFileSync(file + '.new', JSON.stringify(data, null, 1)); fs.renameSync(file + '.new', file); } catch (e) { console.error('[blob] could not save', name, e.message); }
  }
  set(name, value) {
    const rule = RULES[name];
    if (!rule || !rule[1](value)) return false;
    this.settings[name] = value;
    this.write('settings.json', this.settings);
    return true;
  }
  // A chat goes to the top when something is said in it. A picture is remembered as a word, not as a picture.
  keep(chat) {
    if (!chat.msgs.some((m) => m.role === 'user')) return;
    const plain = { id: chat.id, title: chat.title, at: Date.now(), msgs: chat.msgs.map(({ role, text, by, board, seen, files, hint, piece, id, how, cards }) => ({ role, ...(role === 'plate' ? { id, how: how || 'no', cards } : { text }), ...(by ? { by } : null), ...(board ? { board } : null), ...(seen ? { seen: true } : null), ...(files ? { files } : null), ...(hint ? { hint } : null), ...(piece ? { piece } : null) })) };
    this.chats = [plain, ...this.chats.filter((c) => c.id !== chat.id)].slice(0, KEEP);
    this.write('chats.json', this.chats);
  }
  forget(id) { this.chats = id ? this.chats.filter((c) => c.id !== id) : []; this.write('chats.json', this.chats); }
}

module.exports = { Store, RULES, COLORS, SHAPES };
