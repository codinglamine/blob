// Whose words are these? The part of voice/listen.py that decides it, with pretend loudness. It needs Python with numpy: without that it is skipped.
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { python } = require('../src/env');
const CASES = {
  'you alone': [[0.13, 'What is a tuple?', true]],
  'a scream before you': [[0.45, 'Ah.', true], [0.09, 'What is the difference between a list and a tuple?', true]],
  'you walk away': [[0.14, 'What is the difference between a list and a tuple?', true], [0.03, 'And when should I use each one?', true]],
  'somebody shouts a sentence, you are soft': [[0.4, 'I told him the block was next to the road.', true], [0.05, 'What is a tuple?', true]],
  'a video far away': [[0.14, 'Could you check my email?', true], [0.01, 'Let us go.', true]],
  'a long video far away': [[0.14, 'Check my email.', true], [0.01, 'And that is why the whole town went to the river that day.', true]],
  'a knock': [[0.4, 'Oh', false], [0.1, 'What is a tuple?', true]],
  'nothing': [],
};
test('your words are never left out, however loud somebody else is', (t) => {
  const r = spawnSync(python(), ['-X', 'utf8', '-c', "import sys, json; sys.path.insert(0, sys.argv[1]); sys.dont_write_bytecode = True; import listen; print(json.dumps({k: [w for w, _ in listen.judged([tuple(p) for p in v])] for k, v in json.loads(sys.argv[2]).items()}))", path.join(__dirname, '..', 'voice'), JSON.stringify(CASES)], { encoding: 'utf8', windowsHide: true, timeout: 20000 });
  if (r.error || /No module named/.test(r.stderr)) return t.skip('no Python with numpy here');
  assert.deepEqual(JSON.parse(r.stdout), {
    'you alone': ['you'], 'a scream before you': ['you', 'you'], 'you walk away': ['you', 'maybe'], 'somebody shouts a sentence, you are soft': ['you', 'you'],
    'a video far away': ['you', 'not'], 'a long video far away': ['you', 'maybe'], 'a knock': ['you', 'you'], nothing: [],
  });
});
