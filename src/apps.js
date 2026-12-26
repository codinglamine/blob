// "Open Spotify", "switch to Word", "ouvre Discord". Which program do you mean? Windows gives the list of what is in the Start menu, and
// which windows are open. Is it open already, then that window comes to the front; otherwise it is started, the way the Start menu does it.
// Only what stands in the Start menu can be started, so no word on a page can make it run something else.
const { spawn } = require('child_process');
const { BEFORE, AFTER } = require('./remote');
const { bare } = require('./french');
const OPEN = /^(?:(open|launch|start|run|fire up|ouvre(?:-moi)?|lance(?:-moi)?|demarre)|(switch(?: back)? to|go(?: back)? to|jump to|take me to|bring up|pull up|va sur|passe a|retourne sur))\s+(?:up\s+)?(?:(?:the|my|le|la|l'|les|mon|ma|mes)\s*)?(\S.*?)(?:\s+(?:app|application|program|window|programme|fenetre))?$/;
const ALSO = { 'vs code': 'visual studio code', code: 'visual studio code', chrome: 'google chrome', edge: 'microsoft edge', files: 'file explorer', explorer: 'file explorer', 'windows explorer': 'file explorer', calc: 'calculator', teams: 'microsoft teams', ridge: 'ridge browser', 'the browser': 'ridge browser', parametres: 'settings', reglages: 'settings', 'windows settings': 'settings', calculatrice: 'calculator', 'bloc notes': 'notepad', 'power point': 'powerpoint', store: 'microsoft store' };
const EXE = { word: 'winword', powerpoint: 'powerpnt', 'visual studio code': 'code', 'google chrome': 'chrome', 'microsoft edge': 'msedge', 'file explorer': 'explorer', 'microsoft teams': 'ms teams' };
const NOT = /\b(?:uninstall|readme|release notes|documentation|website|support cent)/i;
const plain = (t) => bare(String(t || '')).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(), tight = (t) => plain(t).replace(/ /g, '');
// What was said, when it is that kind of sentence: { name, there } (there: it should be open already).
function appOf(said) {
  const t = bare(String(said || '').trim().replace(BEFORE, '').replace(AFTER, '')).toLowerCase().replace(/[“”".!?]+/g, '').replace(/\s+/g, ' ').trim(); if (!t || t.length > 60) return null;
  const m = OPEN.exec(t); return m && !/^(?:it|this|that|them|a|an|new|ca|cela|un|une)\b/.test(m[3]) ? { name: m[3], there: !!m[2] } : null;
}
const near = (a, b) => { if (Math.abs(a.length - b.length) > 1) return false; let i = 0, j = 0, d = 0; while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++d > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } } return d + (a.length - i) + (b.length - j) <= 1; };
// How well does a name fit what you said? 100: that is it. Under 60 it is only a guess, and then nothing is opened.
function fit(name, said) {
  const n = plain(name), s = ALSO[plain(said)] || plain(said); if (!n || !s) return 0; if (n === s || tight(n) === tight(s)) return 100;
  if (n.startsWith(s + ' ')) return 90 - n.split(' ').length; if (s.length > 2 && n.split(' ').length < 6 && s.split(' ').every((w) => n.split(' ').includes(w))) return 72 - n.split(' ').length; return tight(s).length > 5 && near(tight(n), tight(s)) ? 62 : 0;
}
const best = (list, how, least = 60) => { let top = null, much = least - 1; for (const x of list) { const f = how(x); if (f > much) { much = f; top = x; } } return top; };
class Apps {
  constructor({ hands, start = (id) => spawn('explorer.exe', ['shell:AppsFolder\\' + id], { detached: true, stdio: 'ignore' }).unref() }) { Object.assign(this, { hands, start }); this.list = []; this.at = 0; }
  async all(now) { if (this.list.length && !now && Date.now() - this.at < 30 * 60000) return this.list; const r = await this.hands.ask({ do: 'apps' }, 15000); if (r && Array.isArray(r.apps)) { this.list = r.apps.filter((a) => a && a.name && a.id && !/^https?:|[\r\n"]/i.test(a.id) && !NOT.test(a.name)); this.at = Date.now(); } return this.list; }
  async windows() { const r = await this.hands.ask({ do: 'windows' }); return r && Array.isArray(r.windows) ? r.windows.filter((w) => !/^blob$/i.test(w.exe)) : []; }
  window(list, said, least = 60) { const s = ALSO[plain(said)] || plain(said), exe = tight(EXE[s] || s); return best(list, (w) => { const parts = String(w.title).split(/\s+[-–—|]\s+/); return Math.max(tight(w.exe) === exe ? 95 : 0, fit(parts[parts.length - 1], s), fit(parts[0], s) - 1, s.length > 3 && plain(w.title).includes(s) ? 61 : 0); }, least); }
  // For his own mouse (second.js): the window of a program, wherever it is. Started when it isn't open, and then you get your own window back.
  async quiet(said) {
    const app = best(await this.all(), (a) => fit(a.name, said)), look = (list) => (app && fit(app.name, said) > 85 ? this.window(list, app.name, 95) : this.window(list, said) || (app && this.window(list, app.name))), had = await this.windows(), w = look(had); if (w) return w; if (!app) return null;
    const mine = await this.hands.ask({ do: 'front' }); this.start(app.id); for (let i = 0; i < 20; i++) { await new Promise((y) => setTimeout(y, 500)); const list = await this.windows(), fresh = list.filter((x) => !had.some((h) => h.id === x.id)), it = look(fresh) || (i > 6 && fresh[0]); if (it) { if (mine && mine.front) await this.hands.ask({ do: 'focus', window: mine.front.id }); return it; } } return null;
  }
  // 'there': a window came to the front. 'open': it was started. Null: nothing by that name.
  async open(said, { there = false } = {}) {
    const [apps, windows] = await Promise.all([this.all(), this.windows()]), app = best(apps, (a) => fit(a.name, said)) || (there ? null : best(await this.all(Date.now() - this.at > 60000), (a) => fit(a.name, said)));
    // A name that fits well has to be that very program: "Notion" isn't Notion Calendar.
    const w = app && fit(app.name, said) > 85 ? this.window(windows, app.name, 95) : this.window(windows, said) || (app && this.window(windows, app.name));
    if (w && (there || app)) { const r = await this.hands.ask({ do: 'focus', window: w.id }); if (r && r.ok) return { how: 'there', name: app ? app.name : w.title }; }
    if (!app) return null; this.start(app.id); return { how: 'open', name: app.name };
  }
}
module.exports = { Apps, appOf, fit };
