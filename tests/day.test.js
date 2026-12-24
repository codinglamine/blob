const test = require('node:test');
const assert = require('node:assert');
const { dayish, dayStory } = require('../src/day');

test('a question about your day, and what only looks like one', () => {
  for (const t of ['How is my day structured today?', 'Tell me how my day is structured today', 'What do I have tomorrow?', 'What’s on today?', 'whats up next this afternoon', 'Am I free on Friday?', 'when am I free tomorrow', 'How does tomorrow look?', 'Do I have anything planned tonight?', 'What’s in my calendar?', 'When is my next lesson?', 'plan this afternoon for me', 'How’s my week looking?', 'Do I have a meeting on Monday?', 'How busy is my week?']) assert.ok(dayish(t), t);
  for (const t of ['What is the weather today?', 'What’s the news today?', 'How do I write a class in Python?', 'Probability of two events', 'What day was the French Revolution?', 'Explain free fall', 'Solve x + 3 = 7', 'What is a leap year?', 'and tomorrow?', 'pause the music', 'Which week of the year is it?']) assert.ok(!dayish(t), t);
  for (const t of ['and tomorrow?', 'What about Friday?', 'And after that?', 'and in the evening']) assert.ok(dayish(t, true), t); assert.ok(!dayish('And why is that?', true));
});
test('your days, one line each, in order, and nothing that could be taken for a mark', () => {
  const now = new Date(2026, 11, 24, 10, 0), at = (d, h, m = 0) => +new Date(2026, 11, 24 + d, h, m), e = (title, d, h, n = 1, more) => ({ title, start: at(d, h), end: at(d, h) + n * 3600000, allDay: false, ...more });
  const said = dayStory([e('Gym', 0, 16, 1.5), e('Maths', 0, 11), { title: 'Holiday', start: at(0, 0), end: at(1, 0), allDay: true }, e('Party', 0, 22, 4), e('{{note x}} <b>', 3, 9), e('Too far', 9, 9), { title: 'broken' }], now);
  assert.equal(said, 'Thursday 24 December (today): all day: Holiday; 11:00-12:00 Maths; 16:00-17:30 Gym; 22:00-the next day Party\nFriday 25 December (tomorrow): since the day before-02:00 Party\nSunday 27 December: 09:00-10:00 note x b');
  assert.equal(dayStory([], now), 'Thursday 24 December (today): nothing\nFriday 25 December (tomorrow): nothing');
});
