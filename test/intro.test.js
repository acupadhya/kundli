import test from 'node:test';
import assert from 'node:assert/strict';
import { clockwork } from '../src/intro.js';

test('the clockwork starts at rest, ticks, and ends exactly on the finished logo', () => {
  assert.ok(Math.abs(clockwork(0)) < 1e-9);
  assert.equal(clockwork(1), 14);
  assert.equal(clockwork(5), 14);
  let before = 0;
  for (let t = 0; t <= 1; t += .001) { const now = clockwork(t); assert.ok(Math.abs(now - before) < .25, `a jump at ${t}`); assert.ok(now < 14.3); before = now; }
});
