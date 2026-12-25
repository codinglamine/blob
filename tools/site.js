// Makes out/site: the website as one folder that can go on any web server. It takes his body from the app itself (src/ui), so
// the blob on the site is the real one.     node tools/site.js
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), from = path.join(root, 'site'), out = path.join(root, 'out', 'site');
fs.rmSync(out, { recursive: true, force: true }); fs.cpSync(from, out, { recursive: true }); fs.mkdirSync(path.join(out, 'him'), { recursive: true });
for (const f of ['liquid.js', 'blob.js', 'acts.js', 'pen.js', 'solid.js', 'model.js', 'icons.js', 'blob.css']) { const own = path.join(from, 'him', f); fs.copyFileSync(fs.existsSync(own) ? own : path.join(root, 'src', 'ui', f), path.join(out, 'him', f)); } // site/him: newer ones, for when the site is ahead of the app
// The page with every update is written out here, from the list the app itself shows (src/news.json).
const plain = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;'), day = (d) => new Date(`${d}T12:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const list = JSON.parse(fs.readFileSync(path.join(root, 'src', 'news.json'), 'utf8'));
// The pictures that go with an update (site/shots), and the colour they lie on. One without a picture has him on it.
const SHOTS = { '1.17.0': ['cell', 'sky'], '1.16.0': ['plate', 'lilac'], '1.15.0': ['point', 'sun'], '1.13.0': ['map', 'mint'], '1.12.0': ['', 'sky'], '1.11.0': ['', 'lilac'], '1.8.0': ['quiz', 'sun'], '1.6.0': ['heart', 'sky'] };
const shot = (v) => { const [n, c] = SHOTS[v] || ['', 'sky']; return { c, img: n && fs.existsSync(path.join(from, 'shots', n + '.webp')) ? `<img src="shots/${n}.webp" alt="" loading="lazy" decoding="async">` : '' }; };
const latest = list.filter((r) => r.v.endsWith('.0')).slice(0, 3).map((r) => { const { c, img } = shot(r.v); return `      <a class="card ${c}" href="whats-new.html#v${r.v}"><div><strong>${plain(r.title)}</strong>${img || `<span class="face" data-wear="${r.wear}"></span>`}</div><p>${r.v}<span>${day(r.day)}</span></p></a>`; }).join('\n');
const versions = list.map((r, i) => `${!i || list[i - 1].day !== r.day ? `<p class="day"><time datetime="${r.day}">${day(r.day)}</time></p>\n` : ''}<article${r.v.endsWith('.0') ? '' : ' class="small"'} id="v${r.v}" data-wear="${r.wear}"><h2>${plain(r.title)}</h2><a class="v" href="#v${r.v}">${r.v}</a><ul>${r.new.map((t) => `<li>${plain(t)}</li>`).join('')}</ul>${shot(r.v).img ? `<figure class="${shot(r.v).c}">${shot(r.v).img}</figure>` : ''}</article>`).join('\n');
// <!-- from 1.16.0 -->...<!-- end -->: only there when the app that people get can do it. until: only as long as it can't.
const newer = (a, b) => { const [x, y] = [a, b].map((v) => v.split('.').map(Number)); return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]; };
for (const name of ['index.html', 'whats-new.html']) { const page = path.join(out, name); fs.writeFileSync(page, fs.readFileSync(page, 'utf8').replaceAll('../src/ui/', 'him/').replace('<!-- versions -->', () => versions).replace('<!-- latest -->', () => latest).replace(/<!-- (from|until) ([\d.]+) -->([^]*?)<!-- end -->/g, (m, when, v, text) => ((newer(list[0].v, v) >= 0) === (when === 'from') ? text : '')).replaceAll('{{version}}', list[0].v)); }
const size = (d) => fs.readdirSync(d, { withFileTypes: true }).reduce((n, f) => n + (f.isDirectory() ? size(path.join(d, f.name)) : fs.statSync(path.join(d, f.name)).size), 0);
console.log('made', out, Math.round(size(out) / 1024) + ' KB');
