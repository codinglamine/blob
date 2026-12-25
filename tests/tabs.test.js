const test = require('node:test');
const assert = require('node:assert');
const { tabOf, tabIn } = require('../src/tabs'), { command } = require('../src/french'), { clean } = require('../src/marks');
const short = (r) => (!r ? null : r.to || r.nth || (r.sure === false ? '?' : '') + r.find.toLowerCase());
const all = (rows, how = (t) => t) => { for (const [said, want] of rows) assert.equal(short(tabOf(how(said))), want, said); };

test('a tab, said in the usual ways', () => all([
  ['Next tab.', 'next'], ['Hey Blob, go to the next tab please', 'next'], ['previous tab', 'previous'], ['Switch tabs.', 'back'], ['Yo, switch my tab', 'back'], ['go back to the last tab', 'back'], ['the other tab', 'back'],
  ['Go to the third tab', 3], ['tab 4', 4], ['switch to tab two', 2],
  ['Switch to my Notion tab.', 'notion'], ['go to the YouTube tab in Ridge', 'youtube'], ['Can you open my history essay tab?', 'history essay'], ['take me back to the chemistry tab', 'chemistry'], ['go to the tab with the essay', 'the essay'], ['switch to the tab about cells', 'cells'],
  ['Switch to YouTube.', '?youtube'], ['go back to Notion', '?notion']]));
test('everything else is a question', () => { for (const t of ['Open a new tab', 'close this tab', 'What is a tab?', 'switch to this tab', 'go to 30', 'open YouTube', 'Go over this exercise with me', 'What tabs do I have open about history and economics?', 'go'])
  assert.equal(tabOf(t), null, t); });
test('in French', () => { all([['Onglet suivant', 'next'], ['Va sur mon onglet Notion', 'notion'], ['Change d’onglet', 'back'], ['Reviens à l’onglet d’avant', 'back'], ['Passe à l’onglet précédent s’il te plaît', 'previous'], ['Passe sur YouTube', '?youtube']], command);
  for (const t of ['Passe à la question suivante', 'Reviens sur la question', 'Va plus loin dans l’explication']) assert.equal(tabOf(command(t)), null, t); });
test('the mark of an answer, and never a piece of it on the screen', () => { const s = 'There you go.\n{{tab history essay}}'; assert.deepEqual(tabIn(s), { find: 'history essay' }); assert.equal(tabIn('no'), null);
  for (let i = 1; i <= s.length; i++) assert.ok(!/\{|tab|essay/.test(clean(s.slice(0, i))), clean(s.slice(0, i))); });
