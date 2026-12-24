const test = require('node:test');
const assert = require('node:assert');
const { clean, stepOf, signs, NEW } = require('../src/marks');

test('a piece of an explanation: the mark is for the app, and you never see it', () => {
  assert.equal(stepOf('{{step 2}} So the slope is 2x.'), 2); assert.equal(stepOf('No.'), 0); assert.equal(clean('{{step 2}} So the slope is 2x. What is it at 3?'), 'So the slope is 2x. What is it at 3?');
  assert.equal(clean('{{step 1}}\nThink of a ramp.'), 'Think of a ramp.'); assert.equal(clean('{{ste'), ''); assert.equal(clean('{{step 1'), '');
  const both = '{{new}}{{step 1}} Think of a ramp.'; assert.ok(NEW.test(both)); assert.equal(clean(both.replace(NEW, '')), 'Think of a ramp.'); assert.equal(signs('{{step 1}} Look. {{go 40 25}} There.', true).list.length, 1);
});
