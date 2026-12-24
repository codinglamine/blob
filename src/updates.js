// What is new, and whether there is a newer Blob.
//   src/news.json                  every version and what changed in it, newest first. The page in the panel, the website
//                                  (tools/site.js) and tools/build.js all read this one list.
//   news.json in %APPDATA%\Blob    which version you have read about, which one he told you about, and when he last looked
const LIST = require('./news.json');
const { bare } = require('./french');
const HOME = 'https://github.com/codinglamine/blob/releases', ASK = 'https://api.github.com/repos/codinglamine/blob/releases/latest';
const HOUR = 3600000, DAY = 24 * HOUR;
const BEFORE = '1.7.0'; // the last one other people could have before there was such a page
const newer = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; }; // 1.10 comes after 1.9
const wantsNews = (t) => /^\W*(?:(?:hey|ok|okay) )?(?:blob )?(?:(?:can you |could you )?(?:please )?(?:show me |tell me |open )?(?:what(?: is| s|s)? new|the updates|your updates|the changelog|the release notes)(?: with you| in you| in blob| in this version| page)?|what(?: has| s|s)? changed(?: in you| in blob| in this version| since the update)|(?:montre moi |c est quoi )?(?:les |tes )nouveautes)(?: please)?\W*$/
  .test(bare(t).replace(/[’'-]/g, ' ').replace(/[,.!?]/g, ' ').replace(/\s+/g, ' ').trim());

class News {
  // had: he was on this PC before. Is he new here, then nothing is news.
  constructor({ store, version, fetch, wants, had, now = Date.now }) {
    Object.assign(this, { store, version, fetch, wants, now }); this.fresh = [];
    const s = store.read('news.json'), start = had ? BEFORE : version;
    this.s = { read: start, told: start, ...(s && typeof s === 'object' ? s : null) }; if (!s) this.save();
  }
  save() { this.store.write('news.json', this.s); }
  get unread() { return LIST.filter((r) => newer(r.v, this.s.read)); }
  get out() { return this.s.out && newer(this.s.out, this.version) ? this.s.out : ''; } // a newer one than this
  // What he has to tell, once: that he is a new version, or that there is one to get.
  line() {
    if (newer(this.version, this.s.told)) return `I’m version ${this.version} now. New: ${LIST[0].title.replace(/^(?:A|An|The|No|Your|More|Better|Small|New) /, (w) => w.toLowerCase())}. Click me and I’ll show you.`;
    return this.out && this.s.toldOut !== this.out ? `There’s a newer me: ${this.out}. Click me to see it.` : '';
  }
  told() { if (newer(this.version, this.s.told)) this.s.told = this.version; else this.s.toldOut = this.out; this.save(); }
  read() { const f = this.unread; if (f.length) this.fresh = f.map((r) => r.v); this.s.read = this.s.told = this.version; if (this.out) this.s.toldOut = this.out; this.save(); }
  page() { return { version: this.version, out: this.out, get: this.out && `${HOME}/tag/v${this.out}`, list: LIST.map((r) => ({ v: r.v, day: r.day, title: r.title, new: r.new, fresh: this.fresh.includes(r.v) })) }; }
  // Once a day. The only thing it takes from the answer is the number; where to get it is always the same address.
  async look() {
    if (!this.wants() || this.now() - (this.s.at || 0) < DAY || this.busy) return;
    this.busy = true;
    try {
      const r = await this.fetch(ASK, { headers: { accept: 'application/vnd.github+json', 'user-agent': 'desktop-study-helper/1.0' }, signal: AbortSignal.timeout(8000) });
      if (!r.ok) throw new Error(String(r.status));
      const v = /^v?(\d{1,4}\.\d{1,4}\.\d{1,4})$/.exec(String((await r.json()).tag_name)); if (v) this.s.out = v[1];
      this.s.at = this.now();
    } catch { this.s.at = this.now() - DAY + HOUR; } // no internet: again in an hour
    this.busy = false; this.save();
  }
}
module.exports = { News, LIST, newer, wantsNews };
