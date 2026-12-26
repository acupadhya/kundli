import test from 'node:test';
import assert from 'node:assert/strict';
import { findLines, HEIGHT, packDots, readTraces, unpackDots, WIDTH } from '../src/palm.js';

// Skin that gets brighter to the right, with one dark crease along y = 200.
const skin = Float32Array.from({ length: WIDTH * HEIGHT }, (_, i) => 120 + (i % WIDTH) / 4 - (Math.abs(Math.floor(i / WIDTH) - 200) < 2 ? 30 : 0));

test('finds a crease and ignores uneven light', () => {
  const dots = findLines(skin, 6);
  assert.equal(dots[200 * WIDTH + 150], 1);
  assert.equal(dots.filter((on, i) => on && Math.abs(Math.floor(i / WIDTH) - 200) > 3).length, 0);
});

test('a drawing fits a sheet cell and comes back unchanged, even at its busiest', async () => {
  let seed = 1;
  const noise = Uint8Array.from({ length: WIDTH * HEIGHT }, () => ((seed = (seed * 48271) % 2147483647) & 64 ? 1 : 0));
  for (const dots of [findLines(skin, 6), noise]) {
    const text = await packDots(dots);
    assert.ok(text.length < 21000);
    assert.deepEqual(Array.from(await unpackDots(text)), Array.from(dots));
  }
});

test('spoiled drawings are ignored', async () => {
  assert.equal(await unpackDots('p1:zzz'), null);
  assert.equal(await unpackDots(''), null);
  assert.deepEqual(readTraces('oops'), []);
  assert.deepEqual(readTraces('[[0,1,2,3,4],[99,1,2,3,4],[1,2],[0,"x",2,3,4]]'), [[0, 1, 2, 3, 4]]);
});
