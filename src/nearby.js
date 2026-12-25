// Finding a place: a florist, a restaurant, a pharmacy. The answer is a map with numbers on the whiteboard, and a list beside it.
//
// The places come from OpenStreetMap, the free map everybody can add to: no account, no key. Two questions go there: where is
// this town or street, and what is around it. Only those few words are sent, and only when you ask for a place. What comes back was
// written by strangers, so it is kept as short plain text, and only as something to read.
//
// "Near me": Windows says where this PC is (here.ps1), when its own location switch is on. To the map goes only the middle of about a
// hundred metres around you; how far everything is, is worked out here. Claude hears the distances, never where you are.
const { spawn } = require('child_process'), path = require('path');
const HEAD = { 'user-agent': 'desktop-study-helper/1.0', accept: 'application/json' };
const WHERE = 'https://nominatim.openstreetmap.org/search?', AROUND = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
const MOST = 12, LATE = 9000;
const isPlaces = (name) => /^\W*(?:places?|maps?|nearby)\W*$/i.test(String(name));
const plain = (t, n = 80) => String(t || '').replace(/[<>{}|`\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const oops = (t) => new Error(t);

// "florist | shop=florist | Utrecht": what, as the map calls it, and where. Several kinds: "amenity=cafe or amenity=fast_food".
function wanted(text) {
  const p = String(text || '').split('|').map((t) => t.trim()), tagged = p.findIndex((t, i) => i && /^[a-z_:]+\s*=/.test(t)), tags = tagged > 0 ? kinds(p[tagged]) : [], rest = p.filter((t, i) => t && i !== tagged);
  return { what: plain(rest[0], 60), tags, where: plain(rest.slice(1).join(', '), 100) };
}
const kinds = (t) => String(t).split(/\s+or\s+/i).slice(0, 4).map((one) => [...one.matchAll(/([a-z_:]{2,40})\s*=\s*("[^"]*"|[^\s"=]+)/g)].slice(0, 4).map(([, k, v]) => [k, v.replace(/^"|"$/g, '').replace(/[^\p{L}\p{N}_ .:-]/gu, '').slice(0, 40)]).filter(([, v]) => v)).filter((l) => l.length);
const ask = (tags) => tags.map((l) => l.map(([k, v]) => (/^(?:cuisine|name|sport|brand)$/.test(k) ? `["${k}"~"${v.replace(/[.]/g, '\\\\.').replace(/_/g, '[_ ]')}",i]` : v === 'yes' ? `["${k}"]["${k}"!="no"]` : `["${k}"="${v}"]`)).join('') + (l.some(([k]) => k === 'name') ? '' : '["name"]'));

const ME = /^\W*(?:(?:near|around|close to|by)\s+)?(?:me|here|my (?:place|location|position|house)|moi|ici)\W*$/i;
const nearMe = (t) => /\b(?:near(?:by|est| me| here)?|closest|around (?:me|here)|close (?:by|to me)|where (?:am i|i am)|my (?:location|localization|position)|pr[eè]s d(?:e moi|['’]ici)|autour de moi|(?:la |le |les )?plus proches?|(?:dans le|du) coin|ma position|o[uù] (?:je suis|suis-je))(?![\p{L}])/iu.test(String(t || ''));
// Windows is asked at most once in twenty minutes, and only when you want something near you.
function whereAmI({ start = spawn, script = path.join(__dirname, 'here.ps1'), stays = 20 * 60000 } = {}) {
  let last = null, busy = null;
  return () => {
    if (last && Date.now() - last.at < stays) return Promise.resolve(last); if (busy) return busy;
    busy = new Promise((yes) => { let out = '', p = null; const end = () => { const m = /(-?\d+\.\d+) (-?\d+\.\d+) (\d+)/.exec(out); busy = null; if (m) last = { lat: +m[1], lon: +m[2], within: +m[3], at: Date.now() }; yes(m ? last : null); };
      try { p = start('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script], { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return end(); } p.stdout.on('data', (c) => { out += c; }); p.on('error', end); p.on('close', end); });
    return busy;
  };
}
const metres = (a, b) => { const r = Math.PI / 180, x = (b.lon - a.lon) * r * Math.cos(((a.lat + b.lat) / 2) * r), y = (b.lat - a.lat) * r; return Math.hypot(x, y) * 6371000; };
const far = (m) => (m < 950 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(m < 9500 ? 1 : 0)} km`);

// "Mo-Fr 09:00-18:00; Sa 10:00-17:00" said for today. Anything it can't read for sure gives nothing: rather no hours than wrong ones.
const DAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
function today(hours, now = new Date()) {
  const t = String(hours || '').trim(); if (!t) return ''; if (/^24\/7$/.test(t)) return 'Open day and night'; const d = now.getDay(); let is = 'Closed today';
  for (const rule of t.split(/\s*;\s*/).filter(Boolean)) {
    const m = /^((?:(?:Mo|Tu|We|Th|Fr|Sa|Su|PH|SH)(?:\s*-\s*(?:Mo|Tu|We|Th|Fr|Sa|Su))?\s*,?\s*)*)(off|closed|\d\d?:\d\d\s*-\s*\d\d?:\d\d(?:\s*,\s*\d\d?:\d\d\s*-\s*\d\d?:\d\d)*)$/i.exec(rule); if (!m) return '';
    const days = m[1].replace(/\s+/g, '').split(',').filter(Boolean), on = !days.length || days.some((x) => { const [a, b] = x.split('-').map((y) => DAYS.indexOf(y)); return a < 0 ? false : b === undefined ? a === d : a <= b ? d >= a && d <= b : d >= a || d <= b; });
    if (on) is = /off|closed/i.test(m[2]) ? 'Closed today' : m[2].replace(/\s+/g, '').split(',').map((x) => x.replace('-', ' to ')).join(', ');
  }
  return is;
}
const site = (u) => { try { const x = new URL(/^https?:/i.test(u) ? u : 'https://' + u); return /^https?:$/.test(x.protocol) && x.hostname.includes('.') ? x.href.slice(0, 300) : ''; } catch { return ''; } };
const phoneOf = (t) => { const m = /\+?[\d][\d\s()./-]{5,22}\d/.exec(String(t || '')); return m ? m[0].replace(/\s+/g, ' ') : ''; };
function place(t, lat, lon, mid) {
  const name = plain(t.name); if (!name || !Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  const kind = plain(String(t.cuisine || t.shop || t.amenity || t.tourism || t.leisure || t.office || t.healthcare || '').split(';').slice(0, 2).join(', ').replace(/_/g, ' '), 40), at = { lat, lon };
  return { name, kind: kind === 'yes' ? '' : kind, street: plain([t['addr:street'], t['addr:housenumber']].filter(Boolean).join(' ') || t['addr:place'] || t['addr:suburb'] || '', 70), phone: phoneOf(t.phone || t['contact:phone'] || t['contact:mobile']), hours: today(t.opening_hours), site: site(t.website || t['contact:website'] || ''), lat, lon, away: metres(mid, at) };
}

class Nearby {
  constructor(get, { me = async () => null, home = () => '' } = {}) { Object.assign(this, { get, me, home, known: new Map() }); } // get: fetch, or a pretend one in the tests; me: where you are; home: the place you wrote in the settings
  async json(url, more) { const r = await this.get(url, { headers: HEAD, signal: AbortSignal.timeout(LATE), ...more }); if (!r.ok) throw oops('The map didn’t answer.'); return r.json(); }
  async spot(where) { // the middle of a town, a neighbourhood or a street, and how big it is
    if (ME.test(where)) { const p = await this.me(); if (p) return { lat: p.lat, lon: p.lon, within: p.within, me: true, name: 'you', reach: 1500 }; if (!this.home()) throw oops('Where they are isn’t known: Windows doesn’t say, because location is off in its settings, or there is no answer. Ask them which town or neighbourhood, and look again with that.'); where = this.home(); }
    const key = where.toLowerCase(); if (this.known.has(key)) return this.known.get(key);
    const [g] = await this.json(WHERE + new URLSearchParams({ q: where, format: 'jsonv2', limit: '1' })); if (!g) throw oops(`The map doesn’t know “${where}”. Ask them for the town.`);
    const lat = Number(g.lat), lon = Number(g.lon), b = (g.boundingbox || []).map(Number), size = b.length === 4 && b.every(Number.isFinite) ? metres({ lat: b[0], lon: b[2] }, { lat: b[1], lon: b[3] }) / 2 : 1500;
    const is = { lat, lon, name: plain(g.name || String(g.display_name || where).split(',')[0], 60), reach: Math.max(1000, Math.min(5000, size)) }; this.known.set(key, is); return is;
  }
  async around(mid, tags, r, mid_ = mid) {
    if (mid.me) mid = { ...mid, lat: Number(mid.lat.toFixed(3)), lon: Number(mid.lon.toFixed(3)) }; const from = mid_ || mid;
    const q = `[out:json][timeout:8];(${ask(tags).map((t) => `nwr${t}(around:${Math.round(r)},${mid.lat},${mid.lon});`).join('')});out center tags 80;`; let bad = null;
    for (const host of AROUND) { try { const o = await this.json(host, { method: 'POST', headers: { ...HEAD, 'content-type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(q) }); return (o.elements || []).map((e) => place(e.tags || {}, e.lat ?? (e.center && e.center.lat), e.lon ?? (e.center && e.center.lon), from)).filter(Boolean); } catch (e) { bad = e; } }
    throw bad;
  }
  // The other way round, when the kind isn't known or the big question isn't answered: search for the words.
  async words(what, mid) {
    const d = mid.reach / 111000 * 1.5, x = Number(mid.lon.toFixed(3)), y = Number(mid.lat.toFixed(3)), dx = d / Math.max(0.2, Math.cos(y * Math.PI / 180)), l = await this.json(WHERE + new URLSearchParams({ q: what, format: 'jsonv2', limit: '20', extratags: '1', addressdetails: '1', bounded: '1', viewbox: [x - dx, y + d, x + dx, y - d].map((v) => v.toFixed(4)).join(',') }));
    return l.map((g) => { const a = g.address || {}; return place({ ...(g.extratags || {}), name: g.name, [g.category || 'shop']: g.type, 'addr:street': a.road, 'addr:housenumber': a.house_number }, Number(g.lat), Number(g.lon), mid); }).filter(Boolean);
  }
  // { what, where, mid, list }: the ones that say most about themselves and are near, a dozen at most, each with a number.
  async find(text) {
    const { what, tags, where } = wanted(text); if (!what) throw oops('Say what to look for.'); if (!where && !ME.test(what)) throw oops('It isn’t clear where. Ask them which town or neighbourhood, or use: me.');
    const mid = await this.spot(where || 'me'), of = { what, where: mid.me ? '' : where, mid }; let all = []; if (ME.test(what)) return { ...of, list: [] }; // only the map, with you on it
    if (tags.length) { try { all = await this.around(mid, tags, mid.reach); if (all.length < 4) all = await this.around(mid, tags, mid.reach * 3); } catch (e) { all = await this.words(what, mid).catch(() => { throw e; }); } } else all = await this.words(what, mid);
    const seen = new Set(), rank = (p) => p.away / 150 - (p.phone ? 2 : 0) - (p.hours ? 2 : 0) - (p.street ? 1 : 0) - (p.site ? 1 : 0);
    const list = all.filter((p) => { const k = p.name.toLowerCase() + p.street; return !seen.has(k) && seen.add(k); }).sort((a, b) => rank(a) - rank(b)).slice(0, MOST).sort((a, b) => a.away - b.away).map((p, i) => ({ n: i + 1, ...p, kind: sameAs(p.kind, what) ? '' : p.kind, far: far(p.away) }));
    if (!list.length) throw oops(`There is no ${what} on the map near ${mid.name}. Search the web instead.`);
    return { ...of, list };
  }
}
// For Claude.
// "Florist" beside every florist says nothing.
const sameAs = (kind, what) => { const root = (t) => t.toLowerCase().replace(/[^\p{L}]+/gu, '').replace(/s$/, ''); return root(kind) === root(what); };
const placesStory = (r) => !r.list.length ? 'A map with where they are is on their whiteboard now. You are not told where that is. Say in a few words that it is there.' : `${r.list.length} found near ${r.mid.name === 'you' ? 'them' : r.mid.name}, the nearest first. The distance is from there, in a straight line. They see this list with a map on the whiteboard right now.\n${r.list.map((p) => `${p.n}. ${p.name}${p.kind ? `, ${p.kind}` : ''}${p.street ? `, ${p.street}` : ''}, ${p.far}${p.hours ? `, today: ${p.hours}` : ', hours unknown'}${p.phone ? `, phone ${p.phone}` : ', no phone number'}${p.site ? `, ${p.site}` : ''}`).join('\n')}`;
const mapLink = (p, where) => 'https://www.google.com/maps/search/?' + new URLSearchParams({ api: '1', query: [p.name, p.street, where].filter(Boolean).join(', ') });
const tileUrl = (z, x, y) => (Number.isInteger(z) && Number.isInteger(x) && Number.isInteger(y) && z >= 1 && z <= 19 && y >= 0 && y < 2 ** z && x >= 0 && x < 2 ** z ? `https://tile.openstreetmap.org/${z}/${x}/${y}.png` : '');
module.exports = { Nearby, isPlaces, nearMe, whereAmI, wanted, today, placesStory, mapLink, tileUrl, phoneOf };
