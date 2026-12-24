const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path');
const { Files, isFiles } = require('../src/files');

// A few folders in the temp folder, made anew for every test. Nothing of yours is touched.
function set(answers = []) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'blob-files-')), at = (...p) => path.join(home, ...p), put = (p, text = p) => { fs.mkdirSync(path.dirname(at(p)), { recursive: true }); fs.writeFileSync(at(p), text); };
  for (const p of ['Downloads/acids.pdf', 'Downloads/scan001.pdf', 'Downloads/setup.exe', 'Downloads/half.crdownload', 'Downloads/Code/package.json', 'Downloads/Code/index.html', 'Downloads/Dev/game/main.py', 'Documents/School/acids.pdf', 'Documents/Secret/x.txt', 'Desktop/École été.txt']) put(p); put('Elsewhere/key.txt');
  const kept = {}, binned = [], opened = [], said = [], store = { read: (n) => kept[n] || null, write: (n, v) => { kept[n] = JSON.parse(JSON.stringify(v)); } };
  const talk = ({ say, each }) => new Promise((yes, no) => { said.push(say); let i = 0; const next = () => { const a = answers[Math.min(i++, answers.length - 1)]; each({ type: 'result', result: typeof a === 'string' ? a : JSON.stringify(a) }, (v, e) => (e ? no(e) : yes(v)), (t) => { said.push(t); setImmediate(next); }); }; next(); });
  const files = new Files({ places: () => ({ Downloads: at('Downloads'), Documents: at('Documents'), Desktop: at('Desktop') }), talk, store, bin: async (p) => { binned.push(p); fs.rmSync(p, { recursive: true }); }, open: async (p) => { opened.push(p); return ''; } });
  return { files, at, kept, binned, opened, said, is: (p) => fs.existsSync(at(p)) };
}

test('tidying: first the whole list, then exactly that, and it can be put back', async () => {
  const steps = [{ move: 'Downloads/acids.pdf', to: 'Documents/School' }, { rename: 'Downloads/scan001.pdf', name: 'Biology: notes' }, { bin: 'Downloads/setup.exe' }, { move: 'Desktop/École été.txt', to: 'Documents/New/Notes' }];
  const s = set([{ list: ['Downloads', 'Documents/School'] }, { steps }]), p = await s.files.plan('Files', 'tidy');
  assert.match(s.said[1], /acids\.pdf \| 1 KB/); assert.match(s.said[1], /Code\/ \| folder, 2 things, a project/); assert.match(s.said[1], /Dev\/ .*has a project in it/); assert.doesNotMatch(s.said[1], /crdownload/);
  assert.ok(s.is('Downloads/acids.pdf')); assert.ok(!s.is('Documents/New')); assert.equal(p.word, 'delete'); assert.equal(p.text, 'Move 2 files, rename 1 file and put 1 file in the Recycle Bin');
  assert.match(p.detail, /To Documents\/School:\nacids\.pdf → acids \(2\)\.pdf/); assert.match(p.detail, /To Documents\/New\/Notes \(new folder\):/); assert.match(p.detail, /scan001\.pdf → Biology notes\.pdf/); assert.match(p.detail, /Downloads\/setup\.exe \(1 KB\)/);
  await s.files.carry(p); assert.equal(fs.readFileSync(s.at('Documents/School/acids.pdf'), 'utf8'), 'Documents/School/acids.pdf'); assert.ok(s.is('Documents/School/acids (2).pdf') && s.is('Downloads/Biology notes.pdf') && s.is('Documents/New/Notes/École été.txt') && !s.is('Downloads/acids.pdf')); assert.deepEqual(s.binned, [s.at('Downloads/setup.exe')]);
  const back = await s.files.plan('Files', 'undo'); assert.match(back.done, /^3 files are back where they were\. 1 file went to the Recycle Bin/); assert.ok(s.is('Downloads/acids.pdf') && s.is('Downloads/scan001.pdf') && s.is('Desktop/École été.txt') && !s.is('Documents/New')); await assert.rejects(s.files.undo(), /nothing to put back/i);
});
test('what it never touches: other folders, projects, what is still loading, and a kind of file', async () => {
  const s = set(), no = async (step, why) => assert.rejects(s.files.check([step]), why, JSON.stringify(step));
  await no({ move: 'Elsewhere/key.txt', to: 'Downloads' }, /not found/); await no({ move: '../Elsewhere/key.txt', to: 'Downloads' }, /not found/); await no({ move: 'Downloads/../Elsewhere/key.txt', to: 'Downloads' }, /not found/); await no({ bin: s.at('Elsewhere/key.txt') }, /not found/); await no({ bin: 'Downloads' }, /not found/);
  await no({ move: 'Downloads/acids.pdf', to: 'C:/Windows' }, /can’t go/); await no({ move: 'Downloads/acids.pdf', to: 'Downloads/Code' }, /can’t go/); await no({ move: 'Downloads/acids.pdf', to: 'Documents/con' }, /can’t go/);
  await no({ move: 'Downloads/Code/index.html', to: 'Documents' }, /project/); await no({ bin: 'Downloads/Code' }, /project/); await no({ rename: 'Downloads/Dev', name: 'Old' }, /project/); await no({ bin: 'Downloads/half.crdownload' }, /stays/);
  const p = await s.files.check([{ rename: 'Downloads/acids.pdf', name: 'acids.exe' }]); assert.equal(path.basename(p.ops[0].to), 'acids.exe.pdf'); await assert.rejects(s.files.check(Array(301).fill({ bin: 'Downloads/acids.pdf' })), /300/);
  fs.symlinkSync(s.at('Elsewhere'), s.at('Downloads/link'), 'junction'); await no({ bin: 'Downloads/link/key.txt' }, /not found/); await no({ move: 'Downloads/acids.pdf', to: 'Downloads/link' }, /can’t go/);
});
test('two with the same name both stay, and nothing is written over when something came in between', async () => {
  const s = set(), p = await s.files.check([{ move: 'Downloads/acids.pdf', to: 'Desktop' }, { move: 'Documents/School/acids.pdf', to: 'Desktop' }]); assert.deepEqual(p.ops.map((o) => path.basename(o.to)), ['acids.pdf', 'acids (2).pdf']);
  fs.writeFileSync(s.at('Desktop/acids.pdf'), 'yours'); await assert.rejects(s.files.carry(p), /1 of 2 done.*there now/); assert.equal(fs.readFileSync(s.at('Desktop/acids.pdf'), 'utf8'), 'yours'); assert.ok(s.is('Downloads/acids.pdf')); assert.match(await s.files.undo(), /^1 file is back/); assert.equal(fs.readFileSync(s.at('Desktop/acids.pdf'), 'utf8'), 'yours');
});
test('looking up and opening: accents don’t matter, and nothing that runs is opened', async () => {
  const s = set([{ find: ['ecole ete'] }, { answer: 'On your desktop.' }]); assert.equal(await s.files.look('Files', 'where is it'), 'On your desktop.'); assert.match(s.said[1], /Desktop\/École été\.txt/); assert.doesNotMatch(await s.files.find('main'), /main\.py/);
  const o = set([{ open: 'Downloads/acids.pdf' }]); assert.deepEqual(await o.files.plan('Files', 'open'), { done: 'Opened Downloads/acids.pdf.' }); assert.equal(o.opened.length, 1); const x = set([{ open: 'Downloads/setup.exe' }]); await assert.rejects(x.files.plan('Files', 'open'), /only open/); assert.equal(x.opened.length, 0);
  await assert.rejects(set([{ no: 'Which subject is it for?' }]).files.plan('Files', 'x'), /Which subject/); await assert.rejects(set(['no idea']).files.plan('Files', 'x'), /didn’t work/); await assert.rejects(set([{ list: ['Downloads'] }]).files.plan('Files', 'x'), /too much/);
  for (const n of ['Files', 'my files', 'PC']) assert.ok(isFiles(n)); for (const n of ['Google Drive', 'Notion', 'Filestore']) assert.ok(!isFiles(n));
});
