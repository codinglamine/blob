// Makes out/Blob: Electron under Blob's own name and icon, with this app inside.
//   npm install              gets Electron, once
//   node tools/build.js      then tools/install.ps1 puts it in its place
//   node tools/build.js zip  also makes out/Blob-windows.zip, for other people
const fs = require('fs'), os = require('os'), path = require('path');
const pe = require('./win/pe-resources'), { cutFuses } = require('./win/fuses'), { decodePng } = require('./win/make-ico');
const root = path.join(__dirname, '..'), dist = [path.join(root, 'node_modules', 'electron', 'dist'), path.join(os.homedir(), '.orbe-dev', 'node_modules', 'electron', 'dist')].find((d) => fs.existsSync(path.join(d, 'electron.exe'))), out = path.join(root, 'out', 'Blob');
const { version } = require('../package.json');

{ const [top] = require('../src/news.json'); if (top.v !== version) { console.error(`src/news.json has nothing about ${version} yet: write down what is new first.`); process.exit(1); } }
if (!dist) { console.error('No Electron here yet: npm install'); process.exit(1); }
if (!fs.existsSync(path.join(root, 'voice', 'model', 'bundle.json'))) console.log('Without voice/model it can\'t speak. See the README.');
fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(dist, out, { recursive: true, filter: (f) => { // without what a small still window never uses
  const name = path.basename(f), dir = path.basename(path.dirname(f));
  return !['default_app.asar', 'dxcompiler.dll', 'dxil.dll', 'vk_swiftshader.dll', 'vk_swiftshader_icd.json', 'vulkan-1.dll'].includes(name) && (dir !== 'locales' || ['en-US.pak', 'en-GB.pak'].includes(name));
} });
const exe = path.join(out, 'Blob.exe'); fs.renameSync(path.join(out, 'electron.exe'), exe);
cutFuses(exe); // nobody can use it to run other code
pe.edit(exe, { icon: path.join(root, 'assets', 'blob.ico'), decodePng, version: { ProductName: 'Blob', FileDescription: 'Blob', InternalName: 'Blob', OriginalFilename: 'Blob.exe', LegalCopyright: '', SquirrelAwareVersion: null, CompanyName: 'Blob', FileVersion: version, ProductVersion: version } });
const app = path.join(out, 'resources', 'app');
for (const f of ['src', 'voice', 'assets', 'package.json', 'README.md', 'LICENSE', 'THIRD-PARTY.md']) if (fs.existsSync(path.join(root, f))) fs.cpSync(path.join(root, f), path.join(app, f), { recursive: true, filter: (x) => !x.includes('__pycache__') && !(process.argv.includes('zip') && path.basename(x) === 'fr' && path.basename(path.dirname(x)) === 'model') }); // the French voice is another 340 MB: not in the download
fs.renameSync(path.join(out, 'LICENSE'), path.join(out, 'LICENSE.electron.txt')); fs.copyFileSync(path.join(root, 'LICENSE'), path.join(out, 'LICENSE.txt')); fs.copyFileSync(path.join(root, 'THIRD-PARTY.md'), path.join(out, 'THIRD-PARTY.md'));
for (const f of ['Set up talking.cmd', 'set-up-talking.ps1', 'Read me first.txt']) fs.copyFileSync(path.join(__dirname, 'extra', f), path.join(out, f));
console.log('made', out);
if (process.argv.includes('zip')) { // Windows' own tar can write a zip
  const zip = path.join(root, 'out', 'Blob-windows.zip'); fs.rmSync(zip, { force: true });
  require('child_process').execFileSync(path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe'), ['-a', '-c', '-f', zip, '-C', path.join(root, 'out'), 'Blob'], { stdio: 'inherit' });
  console.log('made', zip, Math.round(fs.statSync(zip).size / 1048576), 'MB', require('crypto').createHash('sha256').update(fs.readFileSync(zip)).digest('hex'));
}
