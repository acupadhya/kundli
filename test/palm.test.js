import test from 'node:test';
import assert from 'node:assert/strict';
import { packDots, readMarks, readTraces, unpackDots } from '../src/palm.js';
import { drawCreases, findHand, mapCreases } from '../src/palm-lines.js';

// A skin-coloured block on grey, brighter to the right, with a clear crease at y = 200 and a faint one at y = 260.
function picture(w, h, k) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const x = (i % w) / k, y = Math.floor(i / w) / k;
    const skin = x > 60 && x < 240 && y > 40;
    const crease = skin && x > 90 && x < 210 ? (Math.abs(y - 200) < 1 ? 40 : Math.abs(y - 260) < 0.6 ? 10 : 0) : 0;
    data.set((skin ? [205, 150, 120] : [110, 115, 120]).map((c) => c + x / 8 - crease), i * 4);
  }
  return { data, width: w, height: h };
}

test('finds the edge of the hand, a clear crease and a faint one, and nothing else', () => {
  const hand = findHand(picture(300, 400, 1));
  assert.equal(hand[200 * 300 + 150], 1);
  assert.equal(hand[200 * 300 + 20], 0);
  const dots = drawCreases(mapCreases(picture(900, 1200, 3), hand, 300), 6);
  const near = (x, y) => [-2, -1, 0, 1, 2].some((d) => dots[(y * 1.5 + d) * 450 + x * 1.5]);
  assert.ok(near(150, 200) && near(150, 260));
  assert.ok([-3, -2, -1, 0, 1, 2, 3].some((d) => dots[150 * 450 + 90 + d]));
  assert.ok(!dots.some((on, i) => on && i % 450 > 100 && i % 450 < 350 && [200, 260, 40].every((y) => Math.abs(Math.floor(i / 450) / 1.5 - y) > 6)));
});

test('a hand that fills the picture has no edge', () => {
  assert.equal(findHand({ data: new Uint8ClampedArray(300 * 400 * 4).fill(180), width: 300, height: 400 }), null);
});

test('a drawing fits a sheet cell and comes back unchanged, even at its busiest', async () => {
  let seed = 1;
  for (const size of [120000, 270000]) {
    const noise = Uint8Array.from({ length: size }, () => ((seed = (seed * 48271) % 2147483647) & 64 ? 1 : 0));
    const text = await packDots(noise);
    assert.ok(text.length < 46000);
    assert.deepEqual(await unpackDots(text), noise);
  }
});

test('marks and traced lines share a list and do not disturb each other', () => {
  const both = JSON.stringify([[0, 1, 2, 3, 4], ['Raised area', 10, 20, 22, 'Mount of Venus', 'Firm'], ['Nonsense', 1, 2, 3, '', '']]);
  assert.deepEqual(readTraces(both), [[0, 1, 2, 3, 4]]);
  assert.deepEqual(readMarks(both), [['Raised area', 10, 20, 22, 'Mount of Venus', 'Firm']]);
});

test('spoiled drawings are ignored', async () => {
  assert.equal(await unpackDots('p1:zzz'), null);
  assert.equal(await unpackDots(''), null);
  assert.deepEqual(readTraces('oops'), []);
  assert.deepEqual(readTraces('[[0,1,2,3,4],[99,1,2,3,4],[1,2],[0,"x",2,3,4]]'), [[0, 1, 2, 3, 4]]);
});
