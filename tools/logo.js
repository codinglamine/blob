// Draws Blob's logo: the word with his face as the o, and the face alone. One colour, eyes and smile cut out, so it works on
// anything. His outline is the app's own (src/ui/liquid.js).     node tools/logo.js   writes site/logo.svg and site/mark.svg
const fs = require('fs'), path = require('path'), vm = require('vm'), root = path.join(__dirname, '..');
const page = vm.createContext({}); vm.runInContext(fs.readFileSync(path.join(root, 'src/ui/liquid.js'), 'utf8'), page);
const edge = vm.runInContext("new Liquid('drop').path(24, 24, 20.5)", page).replace(/\d+\.\d+/g, (n) => String(+(+n).toFixed(2)));
const hero = fs.readFileSync(path.join(root, 'site/index.html'), 'utf8').match(/<path class="[Blb]" d="[^"]+"\/>/g).slice(0, 3).map((p) => p.replace(/ class="\w"/, '')).join('');
const face = (id) => `<mask id="${id}"><path fill="#fff" d="${edge}"/><ellipse fill="#000" cx="18" cy="21.6" rx="2.9" ry="4.8"/><ellipse fill="#000" cx="30" cy="21.6" rx="2.9" ry="4.8"/><path d="M20.4 30.2q3.6 3.700 7.200 0" fill="none" stroke="#000" stroke-width="2.200" stroke-linecap="round"/></mask>`;
const mark = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="3 3 42 42" fill="currentColor">${face('m')}<path mask="url(#m)" d="${edge}"/></svg>\n`;
const logo = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="14 81.700 592.400 224" fill="currentColor">${hero}<g transform="translate(250 124.300) scale(4.100)">${face('o')}<path mask="url(#o)" d="${edge}"/></g></svg>\n`;
fs.writeFileSync(path.join(root, 'site/mark.svg'), mark); fs.writeFileSync(path.join(root, 'site/logo.svg'), logo); console.log('logo', logo.length, 'mark', mark.length);
