const test = require('node:test');
const assert = require('node:assert');
const Module = require('module'), load = Module._load;
Module._load = (name, ...a) => (name === 'electron' ? {} : load(name, ...a)); // no Electron needed for this
const { means } = require('../src/eye');

test('it looks at your screen only when you say so', () => {
  for (const t of ['What’s on my screen?', 'look at my screen please', 'Can you explain my screen', 'help me with the exercise on the screen', 'look at this', 'help me with what I’m working on']) assert.ok(means(t), t);
  for (const t of ['How do I clean my screen?', 'open the on-screen keyboard', 'my screen is broken', 'what is a screen reader', 'screen time tips', 'write a screenplay']) assert.ok(!means(t), t);
});
