// Real pictures and videos for the whiteboard: the periodic table, a map, a painting, a heart. Too much to draw, so it is looked up.
//
// Pictures come from Wikimedia Commons, the library behind Wikipedia: free, no account, and every picture says who made it. Only
// the few words that say what to look for are sent there. Whoever answers, only what is expected is kept: a picture of a kind we
// know, not too big, and texts as plain text.
const HEAD = { 'user-agent': 'desktop-study-helper/1.0' };
const KINDS = { 'image/jpeg': 1, 'image/png': 1, 'image/svg+xml': 1, 'image/gif': 1, 'image/webp': 1 };
const MOST = 6, WIDE = 1280, HUGE = 1920, BIGGEST = 9e6, LATE = 9000;
const FILL = new Set('a an the of in on for with and or to picture photo image photograph diagram chart map labelled labeled showing real'.split(' '));
const OTHER = /[ _(.-](?:ar|az|be|bg|bn|bs|ca|cs|cy|da|de|el|eo|es|et|eu|fa|fi|fr|ga|gl|he|hi|hr|hu|hy|id|is|it|ja|ka|kk|ko|ku|la|lt|lv|mk|ml|mr|ms|nl|no|nn|pl|pt|pt-br|ro|ru|sk|sl|sq|sr|sv|ta|te|th|tr|uk|ur|uz|vi|zh|zh-hans|zh-hant)\)?\.\w+$/i; // the same picture with words in another language
const TONGUE = /\b(?:tamil|hindi|bengali|telugu|malayalam|kannada|marathi|gujarati|punjabi|urdu|arabic|persian|hebrew|russian|ukrainian|polish|czech|german|deutsch|french|spanish|espanol|italian|portuguese|dutch|swedish|norwegian|danish|finnish|greek|turkish|hungarian|romanian|serbian|croatian|bulgarian|chinese|japanese|korean|thai|vietnamese|indonesian|swahili|esperanto|catalan|basque)\b/i; // and with the language written out
const RUDE = /\b(?:penis|vulva|vagina|genital|nud(?:e|es|ity)|naked|porn\w*|erotic\w*|sex(?:ual)?|masturbat\w*|breasts?|nipples?|anus|corpse|gore|suicide|execution|autops\w+|cadaver\w*)\b/i;
const PARTS = /\b(?:diagrams?|anatomy|structure|parts|cross.section|labell?ed)\b/i; // it has to explain: rather a clear drawing of today than a photo, or a plate of 1900 full of small letters
const words = (t) => String(t || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').match(/[a-z0-9]+/g) || [];
const root = (w) => w.replace(/(?:ies|es|s)$/, '');
const plain = (t, n = 120) => String(t || '').replace(/<[^>]*>/g, ' ').replace(/&(?:nbsp|#160);/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, '’').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const INFO = { prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: String(WIDE), iiextmetadatafilter: 'LicenseShortName|Artist|ImageDescription' };

class Library {
  constructor(get) { this.get = get; this.kept = new Map(); } // get: fetch, or a pretend one in the tests
  async ask(host, q, tries = 2) {
    const r = await this.get(`https://${host}/w/api.php?${new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', redirects: '1', ...q })}`, { headers: HEAD, signal: AbortSignal.timeout(LATE) });
    if (r.status === 429 && tries) { await new Promise((done) => setTimeout(done, this.pause || Math.min(6, Number(r.headers.get('retry-after')) || 2) * 1000 + 400)); return this.ask(host, q, tries - 1); } // too many questions in a row: it says how long to wait
    if (!r.ok) throw new Error('The picture library didn’t answer.');
    const j = await r.json(); if (j.error) { // "too busy" comes as if it were an answer: once more, a moment later
      if (/busy|lag|limit|timeout/i.test(j.error.code) && tries) { await new Promise((done) => setTimeout(done, this.pause || 900)); return this.ask(host, q, tries - 1); } throw new Error('The picture library didn’t answer.'); }
    return (j.query || {}).pages || [];
  }

  // Up to six pictures, the likeliest one first. what: a few words, such as "periodic table".
  pictures(what) {
    const key = words(what).join(' '); if (!key) return Promise.resolve([]);
    if (!this.kept.has(key)) { const p = this.find(what); this.kept.set(key, p); p.catch(() => this.kept.delete(key)); if (this.kept.size > 40) this.kept.delete(this.kept.keys().next().value); }
    return this.kept.get(key);
  }
  async find(what) {
    const wanted = words(what).filter((w) => !FILL.has(w)).map(root), by = (a, b) => a.index - b.index, about = wanted.filter((w) => !PARTS.test(w));
    const parts = PARTS.test(what), name = String(what).replace(new RegExp(PARTS.source, 'gi'), ' ').replace(/\b(?:photo|picture|image|map|chart|of|the|an?)\b/gi, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || String(what).slice(0, 80), img = { prop: 'pageimages', piprop: 'name' };
    const [pages, files] = await Promise.all([
      // The article with that name. Only when there is none it is searched for: the search is slower, and sometimes too busy.
      this.ask('en.wikipedia.org', { titles: name[0].toUpperCase() + name.slice(1), ...img }).catch(() => []).then((l) => (l[0] && !l[0].missing ? l : this.ask('en.wikipedia.org', { generator: 'search', gsrsearch: String(what).slice(0, 80), gsrlimit: '1', ...img }).catch(() => []))),
      this.ask('commons.wikimedia.org', { generator: 'search', gsrnamespace: '6', gsrlimit: '16', gsrsearch: String(what).slice(0, 80), ...INFO }).catch((e) => e),
    ]);
    // Is there an article with exactly that name? Then its own picture is nearly always the right one.
    const page = pages[0], exact = page && page.pageimage && words(page.title.replace(/\(.*\)/, '')).filter((w) => !FILL.has(w)).every((w) => wanted.includes(root(w))) && page.pageimage;
    // What stands in the article itself: when the library fails or finds nothing, and when it is about the parts of something.
    const inside = page && (parts || files instanceof Error || !files.length) ? (await this.ask('en.wikipedia.org', { titles: page.title, generator: 'images', gimlimit: '30', ...INFO }).catch(() => [])).filter((p) => !/icon|logo|commons|wiki|symbol|padlock|edit|question|ambox|\.(?:ogg|oga|ogv|webm|pdf)$/i.test(p.title)).map((p, i) => ({ ...p, index: i + 1 })) : [];
    const first = exact ? await this.ask('commons.wikimedia.org', { titles: 'File:' + exact, ...INFO }).catch(() => []) : [];
    if (files instanceof Error && !first.length && !inside.length) throw files;
    const seen = new Set(), all = [...first, ...(files instanceof Error ? [] : files.sort(by)), ...inside].map(card).filter((c) => c && !seen.has(c.name) && seen.add(c.name));
    const said = (c) => words(c.name.replace(/([a-z])([A-Z])/g, '$1 $2')).map(root), score = (c, i) => i + (OTHER.test(c.name) || (TONGUE.test(c.name.replace(/_/g, ' ')) && !TONGUE.test(what)) ? 12 : 0) + (/[^\x00-\u024f]/.test(c.name) ? 6 : 0) + (c.w < 500 && c.kind !== 'image/svg+xml' ? 6 : 0) + (parts ? (c.kind === 'image/svg+xml' ? -5 : 0) + (/\b(?:gray\d*|sobo|brockhaus|plate|18\d\d|19[0-2]\d)\b/i.test(c.name.replace(/_/g, ' ')) ? 14 : 0) + (/unlabell?ed|blank|no.?text|num(?:bered|bers|label)/i.test(c.name) ? 8 : 0) + (/diagram|scheme|schematic|anatomy|structure|parts|labell?ed/i.test(c.name) ? -5 : 0) + (about.some((w) => said(c).includes(w)) ? 0 : 9) : 0) + (about.length > 1 ? about.filter((w) => !said(c).includes(w)).length * 5 : 0) - wanted.filter((w) => said(c).includes(w)).length * 1.5 - (first.length && c.name === card(first[0])?.name ? (parts && c.kind !== 'image/svg+xml' ? 6 : 50) : 0);
    return all.map((c, i) => [score(c, i), c]).sort((a, b) => a[0] - b[0]).slice(0, MOST).map(([, c]) => c);
  }
  // The picture itself, as something a page can show. large: for the big view.
  async load(c, large) {
    const url = large && (c.w > WIDE || c.kind === 'image/svg+xml') ? c.src.replace(`/${WIDE}px-`, `/${HUGE}px-`) : c.src;
    return this.data(url).catch((e) => (url === c.src ? Promise.reject(e) : this.data(c.src)));
  }
  async data(url) {
    const { hostname, protocol } = new URL(url); if (protocol !== 'https:' || !/(?:^|\.)(?:wikimedia\.org|ytimg\.com)$/.test(hostname)) throw new Error('not from there');
    const r = await this.get(url, { headers: HEAD, signal: AbortSignal.timeout(LATE * 2) }), type = String(r.headers.get('content-type')).split(';')[0];
    if (!r.ok || !KINDS[type] || type === 'image/svg+xml') throw new Error('The picture didn’t come.');
    const b = Buffer.from(await r.arrayBuffer()); if (b.length > BIGGEST) throw new Error('That picture is too big.');
    return `data:${type};base64,${b.toString('base64')}`;
  }

  // A video: does it exist, what is it really called, and its little picture. YouTube says so without an account.
  async video(url) {
    const id = videoOf(url); if (!id) return null;
    const r = await this.get(`https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v=${id}`, { headers: HEAD, signal: AbortSignal.timeout(LATE) }); if (!r.ok) return null;
    const m = await r.json(); return { url: `https://www.youtube.com/watch?v=${id}`, title: plain(m.title, 110), by: plain(m.author_name, 60), data: await this.data(`https://i.ytimg.com/vi/${id}/mqdefault.jpg`).catch(() => '') };
  }
}
function card(p) {
  const i = p && p.imageinfo && p.imageinfo[0]; if (!i || !KINDS[i.mime] || !i.thumburl) return null;
  const m = i.extmetadata || {}, get = (k) => (m[k] ? plain(m[k].value) : ''), name = p.title.replace(/^File:/, '');
  if (i.mime !== 'image/svg+xml' && (RUDE.test(name) || RUDE.test(get('ImageDescription')))) return null;
  if (i.width / i.height > 6 || i.height / i.width > 4 || i.width < 200) return null; // a strip, or a stamp
  return { name, title: plain(name.replace(/\.\w+$/, '').replace(/_/g, ' '), 90), kind: i.mime, w: i.width, h: i.height, src: i.thumburl, page: i.descriptionurl, by: get('Artist').replace(/^(?:User:|by )/i, '').slice(0, 60), rights: get('LicenseShortName').slice(0, 30) };
}
const videoOf = (url) => (/^https:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:[^#\s]*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})(?![\w-])/.exec(String(url)) || [])[1] || '';

// "picture periodic table | caption", "video https://... | title", "link https://... | title": what is asked for in a line for the board.
function wish(row) {
  const m = /^\s*(picture|photo|image|video|link|page)\s+(\S[^|]*?)\s*(?:\|\s*(.*?)\s*)?$/i.exec(row); if (!m) return null;
  const kind = { photo: 'picture', image: 'picture', page: 'link' }[m[1].toLowerCase()] || m[1].toLowerCase(), url = /^https?:\/\/\S+$/i.test(m[2]);
  if (kind === 'link' && !url) return null; if (kind === 'picture' && url) return null;
  return { kind, what: m[2].slice(0, url ? 900 : 80), label: (m[3] || '').slice(0, 140) };
}
module.exports = { Library, wish, videoOf, card, plain };
