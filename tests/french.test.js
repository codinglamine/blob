const test = require('node:test');
const assert = require('node:assert');
const { langOf, command, say } = require('../src/french');
const { where } = require('../src/where'), { remote } = require('../src/remote');
const { YES, NO, SEND, SAID, NOTHING_MORE, patience, settles, scrap, goesOn } = require('../src/turns');
const { dayish } = require('../src/day'), { taskish, whenOf } = require('../src/tasks'), { plain } = require('../src/voice');

test('which language: the little words tell, and nothing to go by is the one from before', () => {
  for (const t of ['Comment ça marche ?', 'Explique-moi les dérivées', 'La dérivée de x² est 2x.', 'C’est quoi une mole ?', 'Quelle heure est-il', 'C’est quoi la différence entre supply and demand ?']) assert.equal(langOf(t), 'fr', t);
  for (const t of ['What is a derivative?', 'My brother is in Paris', 'Help me with question 3', 'What does déjà vu mean?']) assert.equal(langOf(t, 'fr'), 'en', t);
  for (const t of ['42.', 'x = 3', 'ok']) { assert.equal(langOf(t, 'fr'), 'fr'); assert.equal(langOf(t, 'en'), 'en'); }
});
test('short commands in French become the English ones, and a question never does', () => {
  for (const [t, en] of [['Va en haut à gauche.', 'go to the top left'], ['Mets-toi en bas à droite, s’il te plaît', 'go to the bottom right'], ['Viens ici', 'come here'], ['Va vers le bouton rechercher', 'go to the button'], ['Ouvre le tableau', 'open the board'], ['Montre-moi mes tâches', 'open my tasks']]) assert.equal(command(t), en, t);
  for (const [t, what] of [['Hé Blob, arrête la musique', { do: 'music', to: 'pause' }], ['Chanson suivante', { do: 'music', to: 'next' }], ['Mets le volume à trente', { do: 'volume', to: 30 }], ['Baisse un peu le son', { do: 'volume', by: -5 }], ['Coupe le son', { do: 'volume', mute: true }], ['Prends une note : acheter de l’encre', { do: 'note', text: 'Acheter de l’encre' }]]) assert.deepEqual(remote(command(t)), what, t);
  for (const t of ['Va plus loin dans l’explication', 'Monte-moi un plan', 'Mets la formule sur le tableau', 'Coupe le triangle en deux', 'Note que x > 0', 'Prends une note de ça', 'Passe à la question suivante', 'Lance une recherche sur la musique baroque', 'Go to the top left', 'Descends-tu souvent ?']) assert.equal(command(t), '', t);
  const about = { at: { x: 500, y: 500 }, pointer: { x: 0, y: 0 }, home: { x: 9, y: 9 }, r: 30, area: { x: 0, y: 0, width: 1000, height: 800 } }; assert.ok(where(command('Va en haut à gauche'), about).to.x < 100);
});
test('yes, no, send it, delete it: each with its own word', () => {
  for (const t of ['Oui.', 'oui vas-y', 'D’accord.']) assert.ok(YES.test(t) && !NO.test(t), t); for (const t of ['Non.', 'non merci', 'Attends']) assert.ok(NO.test(t) && !YES.test(t), t);
  for (const t of ['Envoie-le', 'oui envoie le mail', 'send it']) assert.ok(SEND.test(t), t); for (const t of ['Supprime.', 'supprime-les', 'delete it', 'yes delete them all']) assert.ok(SAID.delete.test(t) && !YES.test(t), t);
  for (const t of ['Oui.', 'yes', 'supprime pas', 'supprime le premier', 'don’t delete it', 'delete the first one', 'ne supprime pas ça']) assert.ok(!SAID.delete.test(t), t); for (const t of ['Merci !', 'Non, c’est bon.', 'c’est tout merci']) assert.ok(NOTHING_MORE.test(t), t);
});
test('it waits when you are still thinking, in French too', () => {
  assert.equal(patience('Je voudrais savoir pourquoi'), 4000); assert.equal(patience('Explique-moi les acides et'), 4000); assert.equal(patience('C’est quoi la dérivée de x² ?'), 900); assert.equal(patience('I want a car'), 2000);
  for (const t of ['Check my email.', 'Hey Blob, can you add milk to my list.', 'Open Spotify.', 'Ouvre mes mails.', 'Explique-moi les acides.', 'Remind me to call Nora.']) assert.equal(patience(t), 1400, t);
  for (const t of ['Show me.', 'Explain to me', 'Montre-moi.', 'Add milk and', 'Remind me to call the']) assert.equal(patience(t), 4000, t); for (const t of ['Yes, do it.', 'No thanks.', 'Send it.', 'Oui vas-y']) assert.ok(settles(t), t); assert.ok(!settles('Yes but make it shorter'));
  assert.ok(scrap('ah oui voilà')); assert.ok(!scrap('Et demain ?')); assert.ok(!goesOn('euh oui')); assert.ok(goesOn('mais avec trois termes'));
});
test('your day, your list, and a date in French', () => {
  for (const t of ['C’est quoi mon programme aujourd’hui ?', 'Est-ce que je suis libre vendredi ?', 'J’ai quoi demain ?']) assert.ok(dayish(t), t); assert.ok(!dayish('Quelle est la météo aujourd’hui ?')); assert.ok(dayish('Et demain ?', true)); assert.ok(taskish('Rappelle-moi d’appeler Theo')); assert.ok(!taskish('C’est quoi une mole ?'));
  const w = whenOf('maths demain à 17h30', new Date(2026, 11, 24, 15)); assert.equal(w.title, 'maths'); assert.equal(+w.due, +new Date(2026, 11, 25, 17, 30));
});
test('maths out loud, in the right language', () => {
  assert.equal(plain('Donc a × b = x².', 'fr'), 'Donc a fois b égale x au carré.'); assert.equal(plain('So a × b = x².', 'en'), 'So a times b equals x squared.'); assert.notEqual(say('done', 'fr'), say('done', 'en'));
});
