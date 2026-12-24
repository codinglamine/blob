// Its voice. A small Python program (voice/speak.py) makes the sound on this PC; the blob's window plays it and moves its
// mouth to it. It starts with the first sentence that is ready, so you don't wait for the end of a long answer. Like the
// ears, it leaves when it has had nothing to say for a while.
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const { python } = require('./env');
const { SIGN, SIGNS } = require('./marks');
const { langOf } = require('./french');

const PEOPLE = { michael: 'Michael', george: 'George', paul: 'Paul', eve: 'Eve', jane: 'Jane', vera: 'Vera' };
const REST = 4 * 60000;
const MODEL = path.join(__dirname, '..', 'voice', 'model');

// An answer as it is said out loud: without the marks, the code, the tables and the links.
const plain = (t, lang) => (lang === 'fr' ? enFrancais : (x) => x)(t.replace(/```[\s\S]*?(```|$)/g, ' ').replace(/^\s*\|.*$/gm, ' ').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/https?:\/\/\S+/g, '').replace(/^\s*(#{1,6}|>|[-*+]|\d+[.)])\s+/gm, '').replace(/[*_`~#]/g, '').replace(/([^\s.!?:;,])[ \t]*\n+/g, '$1. ')
  .replace(/[′']{2}/g, ' double prime').replace(/′|(?<=\b[a-z])'(?=\s*(?:=|\())/g, ' prime').replace(/\s*\^\s*\(([^)]+)\)/g, ' to the $1').replace(/\s*\^\s*2\b/g, ' squared').replace(/\s*\^\s*3\b/g, ' cubed').replace(/\s*\^\s*(-?\w+)/g, ' to the $1').replace(/×/g, ' times ').replace(/÷/g, ' divided by ').replace(/≤/g, ' at most ').replace(/≥/g, ' at least ').replace(/=/g, ' equals ').replace(/√/g, ' the square root of ').replace(/²/g, ' squared').replace(/³/g, ' cubed').replace(/π/g, 'pi').replace(/±/g, ' plus or minus ').replace(/\s*→/g, ', ').replace(/%/g, ' percent').replace(/°C?/g, ' degrees')).replace(/\s+/g, ' ').trim();
// The signs were read as English words: in French they get French ones. They stand between spaces that the lines above put there.
const SIGNES = [[/ double prime\b/g, ' seconde'], [/ to the /g, ' puissance '], [/ squared\b/g, ' au carré'], [/ cubed\b/g, ' au cube'], [/ times /g, ' fois '], [/ divided by /g, ' divisé par '], [/ at most /g, ' inférieur ou égal à '], [/ at least /g, ' supérieur ou égal à '], [/ equals /g, ' égale '], [/ the square root of /g, ' racine carrée de '], [/ plus or minus /g, ' plus ou moins '], [/ percent\b/g, ' pour cent'], [/ degrees\b/g, ' degrés']];
function enFrancais(t) { return SIGNES.reduce((x, [en, fr]) => x.replace(en, fr), t).replace(/[«»]\s?|\s?»/g, ''); }

class Voice {
  constructor({ settings, tell, start = spawn }) { Object.assign(this, { settings, tell, start }); this.proc = null; this.id = 0; this.left = 0; this.lines = new Map(); this.lang = 'en'; this.fresh(); } // lines: each sentence as you read it, by its number
  get can() { return fs.existsSync(path.join(MODEL, 'bundle.json')); }
  mine(lang) { return lang !== 'fr' || this.settings().french !== 'windows'; } // its own voice, or the one Windows has
  get who() { const { who } = this.settings(); return PEOPLE[who] ? who : 'michael'; }

  run() {
    clearTimeout(this.timer);
    if (this.proc) return this.proc;
    const proc = this.proc = this.start(python(), ['-u', path.join(__dirname, '..', 'voice', 'speak.py')], { windowsHide: true, env: { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1' }, stdio: ['pipe', 'pipe', 'ignore'] });
    let rest = '';
    proc.stdout.setEncoding('utf8');
    proc.stdout.on('data', (c) => { rest += c; for (let n = rest.indexOf('\n'); n >= 0; n = rest.indexOf('\n')) { let m; try { m = JSON.parse(rest.slice(0, n)); } catch { m = null; } rest = rest.slice(n + 1); if (m && proc === this.proc) this.hear(m); } });
    proc.stdin.on('error', () => {});
    const gone = () => { if (proc !== this.proc) return; this.proc = null; if (this.left) { this.left = 0; this.tell('done'); } };
    proc.on('error', gone); proc.on('close', gone);
    return proc;
  }
  send(o) { try { this.run().stdin.write(JSON.stringify(o) + '\n'); } catch {} }
  ready() { if (this.can) { this.send({ do: 'load', voice: this.who, lang: this.lang, own: this.mine(this.lang) }); this.rest(); } }

  // --- Saying things -----------------------------------------------------------------------------------
  say(text) {
    const seen = text.replace(/```[\s\S]*?(```|$)|^\s*\|.*$/gm, ' ').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/^\s*(#{1,6}|>|[-*+])\s+/gm, '').replace(/\*\*|__|`/g, '').replace(/\s+/g, ' ').trim(); const lang = this.lang = langOf(text.replace(/```[\s\S]*?(```|$)/g, ' '), this.lang); text = plain(text, lang); if (!/[\p{L}\p{N}]/u.test(text)) return; this.main ||= lang; // every sentence in its own language; main: the one this answer began in, which gets its own voice
    if (!this.can) { this.tell('windows', text); return; } // without its own voice: the one Windows has
    this.told = ((this.told || '') + ' ' + text).slice(-900);
    this.left++; this.lines.set(this.id + 1, seen); this.lines.delete(this.id - 60); this.send({ do: 'say', id: ++this.id, voice: this.who, lang, text, own: lang === this.main && this.mine(lang), ...(this.slow ? { slow: true } : null) }); // slow: it explains something
  }
  // Words from the microphone while it speaks: mostly its own words means it heard itself.
  echo(text) { const list = (t) => t.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [], own = new Set(list(this.told || '')), all = list(text); return !all.length || all.filter((w) => own.has(w)).length / all.length > 0.6; }
  // A few words it always has ready, so that it answers to its name at once.
  clip(name) { try { this.tell('sound', fs.readFileSync([...(this.lang === 'fr' && this.mine('fr') ? [`fr/${this.who}-${name}.pcm`] : []), `${this.who}-${name}.pcm`].map((f) => path.join(MODEL, f)).find((f) => fs.existsSync(f))).toString('base64')); return true; } catch { return false; } }
  hush() { this.fresh(); this.first = this.id + 1; if (this.left) { this.left = 0; if (this.proc) this.send({ do: 'hush' }); } this.rest(); }
  hear(m) {
    if (m.id < this.first) return; // from before it was told to be quiet
    if (m.sound) this.tell('sound', m.sound, m.id);
    if (m.end || m.error) { this.left = Math.max(0, this.left - 1); if (!this.left) { this.rest(); this.tell('done'); } }
  }

  // --- Reading along while Claude writes: every sentence as soon as it is whole ---------------------------
  fresh() { this.slow = false; this.main = ''; this.upTo = 0; this.over = false; if (this.first === undefined) this.first = 0; }
  follow(draft, whole) {
    if (this.over) return;
    const src = draft.search(/^\W*sources?:?\W*$|^\W*sources?:/im); if (src >= 0) { draft = draft.slice(0, src); whole = true; } // links are for looking at
    let to = this.upTo;
    if (whole) to = draft.length; else for (const m of draft.matchAll(/[.!?…](?=\s)|\n/g)) { const end = m.index + 1; if (end > to && (draft.slice(0, end).match(/```/g) || []).length % 2 === 0 && plain(draft.slice(this.upTo, end)).length > 14) to = end; }
    if (!this.upTo && to === 0 && !whole) { const m = /^[^\n]{26,}?[,;:](?=\s)/.exec(draft); if (m && !/[*`|\[{]/.test(m[0])) to = m[0].length; } // the very first words may stop at a comma: then it starts talking sooner
    if (to > this.upTo) { const bit = draft.slice(this.upTo, to); this.upTo = to; for (const part of bit.split(/([\ue000-\uf8ff])/)) { if (SIGNS.test(part)) this.tell('sign', { before: this.id + 1, n: part.charCodeAt(0) - SIGN }); else this.say(part); } } // a mark belongs to the words that come after it
    if (whole) this.over = true;
  }
  rest() { clearTimeout(this.timer); this.timer = setTimeout(() => { if (this.left) this.rest(); else this.end(); }, REST); if (this.timer.unref) this.timer.unref(); }
  end() { const p = this.proc; this.proc = null; this.left = 0; clearTimeout(this.timer); if (p) { try { p.stdin.end(); } catch {} try { p.kill(); } catch {} } }
}

const FRENCH = fs.existsSync(path.join(MODEL, 'fr', 'bundle.json')); // is its own French voice there?
module.exports = { Voice, PEOPLE, plain, FRENCH };
