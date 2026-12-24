const test = require('node:test');
const assert = require('node:assert');
const { remote, remotesIn, sorry } = require('../src/remote');
const { clean } = require('../src/marks');
const short = (r) => (!r ? null : r.do === 'music' ? r.to : r.do === 'note' ? 'note ' + r.text : 'mute' in r ? (r.mute ? 'mute' : 'unmute') : r.to !== undefined ? '=' + r.to : (r.by > 0 ? '+' : '') + r.by);
const all = (rows) => { for (const [said, want] of rows) assert.equal(short(remote(said)), want, said); };

test('music, said in the usual ways', () => all([
  ['Pause.', 'pause'], ['pause the music', 'pause'], ['Hey Blob, can you stop the music please?', 'pause'], ['Pause this song.', 'pause'], ['stop playing music', 'pause'],
  ['Play.', 'play'], ['play some music', 'play'], ['Resume the music.', 'play'], ['keep playing', 'play'], ['Next song.', 'next'], ['Skip this song', 'next'], ['skip this one', 'next'], ['play the next track please', 'next'],
  ['Previous song', 'previous'], ['go back to the last song', 'previous'], ['go back one song', 'previous']]));
test('volume, with and without a number', () => all([
  ['Volume 30', '=30'], ['Set the volume to 30%.', '=30'], ['turn it down to twenty percent', '=20'], ['put the music at 45', '=45'], ['volume to max', '=100'], ['Turn the volume to 250', '=100'],
  ['Turn it up.', '+10'], ['turn up the music', '+10'], ['louder', '+10'], ['make it a bit louder please', '+5'], ['Turn the volume down a little', '-5'], ['turn it down a lot', '-25'], ['quieter', '-10'], ['lower the volume by 15', '-15'], ['volume up', '+10'],
  ['mute', 'mute'], ['Mute the sound.', 'mute'], ['unmute', 'unmute']]));
test('notes: your words, as you said them', () => all([
  ['Take a note: buy ink for the printer.', 'note Buy ink for the printer.'], ['Hey Blob, make a note that Sam comes at 5.', 'note Sam comes at 5.'], ['Write down a note saying ask about the lab report', 'note Ask about the lab report'],
  ['new note, ideas for the art project', 'note Ideas for the art project'], ['note down page 52 number 3', 'note Page 52 number 3'], ['Add bring the calculator to my notes.', 'note Bring the calculator']]));
test('everything else is a question, or Claude has to write it', () => all([
  'Stop.', 'stop it', 'next', 'Next question', 'skip', 'skip this question', 'play Blinding Lights', 'What is the volume of a sphere?', 'Find the volume of the cone.', 'volume of a cylinder with radius 3', 'Note that x > 0.', 'Note that the volume is 30.', 'make a note of that', 'take a note of what you just said',
  'Add this to my notes', 'write down the derivative of x squared', 'Is it louder at 30 metres?', 'What note is 440 Hz?', 'Turn it into a graph', 'turn the page', 'Set x to 30', 'go to 30', 'raise it to the power of 2', 'Take a note.', 'mute the microphone', 'How do I play a note on the piano?'].map((t) => [t, null])));
test('the marks of an answer, and never a piece of one on the screen', () => {
  const said = 'Done.\n{{music next}}\n{{volume 30}}\n{{volume -10}}\n{{volume mute}}\n{{note Kinetic energy\nE = ½mv²}}\n{{music explode}}\n{{volume loud}}';
  assert.deepEqual(remotesIn(said).map(short), ['next', '=30', '-10', 'mute', 'note Kinetic energy\nE = ½mv²']); assert.equal(clean(said).trim(), 'Done.');
  for (let i = 1; i <= said.length; i++) assert.ok(!/\{|music|volume|note|½/.test(clean(said.slice(0, i))), clean(said.slice(0, i)));
  assert.match(sorry({ do: 'music' }, null), /notch/); assert.match(sorry({ do: 'music' }, { ok: false, error: 'nothing' }), /Nothing/);
});
