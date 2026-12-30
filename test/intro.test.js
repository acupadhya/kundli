import test from 'node:test';
import assert from 'node:assert/strict';
import { turned } from '../src/orrery.js';

test('the opening winds up and down smoothly and ends on the finished logo', () => {
  assert.deepEqual([turned(0), turned(.5), turned(1), turned(5)].map((x) => +x.toFixed(9)), [0, .5, 1, 1]);
  const steps = Array.from({ length: 156 }, (_, i) => turned((i + 1) / 156) - turned(i / 156));
  assert.ok(steps.every((s) => s > 0)); // never backwards
  assert.ok(steps.every((s, i) => !i || Math.abs(s - steps[i - 1]) < .0003)); // no jolt
});
