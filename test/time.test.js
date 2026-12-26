import test from 'node:test';
import assert from 'node:assert/strict';
import { stepTime } from '../src/time.js';

test('steps through time, keeping to the end of short months', () => {
  const at = (...parts) => new Date(...parts);
  assert.deepEqual(stepTime(at(2023, 0, 31, 9, 30), 'month', 1), at(2023, 1, 28, 9, 30));
  assert.deepEqual(stepTime(at(2024, 1, 29, 9, 30), 'year', -1), at(2023, 1, 28, 9, 30));
  assert.deepEqual(stepTime(at(2024, 0, 15), 'month', -1), at(2023, 11, 15));
  assert.deepEqual(stepTime(at(2023, 11, 31, 23, 59), 'minute', 1), at(2024, 0, 1));
  assert.deepEqual(stepTime(at(2023, 11, 31, 23, 30), 'hour', 1), at(2024, 0, 1, 0, 30));
  assert.deepEqual(stepTime(at(2024, 2, 1), 'day', -1), at(2024, 1, 29));
});
