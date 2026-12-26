import test from 'node:test';
import assert from 'node:assert/strict';
import { nest } from '../src/plans.js';

const shape = (nodes) => nodes.map(({ plan, inside }) => (inside.length ? [plan.id, shape(inside)] : plan.id));
const p = (id, start, end) => ({ id, start, end });

test('a plan goes inside the closest plan that holds its dates', () => {
  assert.deepEqual(shape(nest([
    p('sookshma', '2021-02-01', '2021-03-01'), p('antar', '2021-01-01', '2022-01-01'), p('maha', '2020-01-01', '2030-01-01'),
    p('last antar', '2029-01-01', '2030-01-01'), p('first antar', '2020-01-01', '2021-01-01'), p('next maha', '2030-01-01', '2040-01-01'),
  ])), [['maha', ['first antar', ['antar', ['sookshma']], 'last antar']], 'next maha']);
});

test('the same dates and dates that only overlap stay side by side', () => {
  assert.deepEqual(shape(nest([p('a', '2020-01-01', '2021-01-01'), p('b', '2020-01-01', '2021-01-01'), p('c', '2020-06-01', '2022-01-01')])), ['a', 'b', 'c']);
  assert.deepEqual(nest([]), []);
});

test('a consultation in the gap of a combined one is not inside it', () => {
  const both = { ...p('both', '2020-01-01', '2031-01-01'), parts: [{ start: '2020-01-01', end: '2021-01-01' }, { start: '2030-01-01', end: '2031-01-01' }] };
  assert.deepEqual(shape(nest([p('gap', '2025-01-01', '2025-02-01'), both, p('in', '2030-02-01', '2030-03-01'), p('day', '2020-05-05', '2020-05-05')])), [['both', ['day', 'in']], 'gap']);
});
