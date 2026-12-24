// Makes out/site: the website as one folder that can go on any web server. It takes his body from the app itself (src/ui), so
// the blob on the site is the real one.     node tools/site.js
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), from = path.join(root, 'site'), out = path.join(root, 'out', 'site');
fs.rmSync(out, { recursive: true, force: true }); fs.cpSync(from, out, { recursive: true }); fs.mkdirSync(path.join(out, 'him'));
for (const f of ['liquid.js', 'blob.js', 'acts.js', 'blob.css']) fs.copyFileSync(path.join(root, 'src', 'ui', f), path.join(out, 'him', f));
const page = path.join(out, 'index.html'); fs.writeFileSync(page, fs.readFileSync(page, 'utf8').replaceAll('../src/ui/', 'him/'));
const size = (d) => fs.readdirSync(d, { withFileTypes: true }).reduce((n, f) => n + (f.isDirectory() ? size(path.join(d, f.name)) : fs.statSync(path.join(d, f.name)).size), 0);
console.log('made', out, Math.round(size(out) / 1024) + ' KB');
