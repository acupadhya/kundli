import test from 'node:test';
import assert from 'node:assert/strict';
import { ashtakavarga, bhavaOf, chalit, karakas, nakshatra, panchangaLimbs, states, subLords, subPeriods, varga, VARGAS, vimshottari } from '../src/jyotish.js';

test('divisional charts follow Parashara', () => {
  const cases = [ // longitude, division, sign
    [10, 2, 4], [20, 2, 3], [40, 2, 3], [50, 2, 4], [15, 3, 4], [38, 4, 4], [31, 7, 7], [31, 9, 9], [61, 9, 6], [31, 10, 9],
    [59, 12, 0], [31, 16, 4], [61, 20, 4], [1, 24, 4], [31, 24, 3], [31, 27, 3], [6, 30, 10], [12, 30, 8], [29, 30, 6], [36, 30, 5], [58, 30, 7],
    [31, 40, 7], [61, 45, 9], [1, 60, 2], [359.9999, 60, 10],
  ];
  for (const [lon, n, sign] of cases) assert.equal(varga(lon, n), sign, `D-${n} of ${lon}`);
  for (const [n] of VARGAS) for (let l = 0; l < 360; l += 0.25) assert.ok(varga(l, n) >= 0 && varga(l, n) < 12);
});

test('nakshatra and pada', () => {
  assert.deepEqual([nakshatra(0).name, nakshatra(0).pada], ['Aswini', 1]);
  assert.deepEqual([nakshatra(359.99).name, nakshatra(359.99).pada], ['Revati', 4]);
});

test('Rahu is ranked backwards among the karakas', () => {
  const p = (name, lon) => ({ name, lon });
  const k = karakas([p('Sun', 29), p('Moon', 5), p('Rahu', 0.5), p('Ketu', 180.5)]);
  assert.deepEqual(k, { Rahu: 'AK', Sun: 'AmK', Moon: 'BK' });
});

test('vimshottari: half of Aswini leaves half of Ketu, and parts add up', () => {
  const d = vimshottari(360 / 27 / 2);
  assert.equal(d[0].lord, 'Ketu');
  assert.ok(Math.abs(d[0].start + d[0].years - 3.5) < 1e-9);
  assert.equal(d[1].lord, 'Venus');
  const sub = subPeriods(d[1]);
  assert.equal(sub[0].lord, 'Venus');
  assert.ok(Math.abs(sub[8].start + sub[8].years - d[2].start) < 1e-9);
});

test('tithi and karana at the ends of the month', () => {
  const at = (e) => { const x = panchangaLimbs(0, e); return [x.tithi[0], x.karana[0]]; };
  assert.deepEqual(at(1), ['Sukla Pratipat', 'Kimstughna']);
  assert.deepEqual(at(7), ['Sukla Pratipat', 'Bava']);
  assert.deepEqual(at(175), ['Pournami', 'Bava']);
  assert.deepEqual(at(181), ['Krishna Pratipat', 'Balava']);
  assert.deepEqual(at(345), ['Krishna Chaturdasi', 'Sakuni']);
  assert.deepEqual(at(359), ['Amavasya', 'Naga']);
});

test('ashtakavarga gives the classical totals', () => {
  const points = ['Lagna', 'Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'].map((name, i) => ({ name, lon: i * 47 }));
  for (const jhora of [true, false]) assert.deepEqual(ashtakavarga(points, jhora).map((r) => r.signs.reduce((a, b) => a + b)), [48, 49, 39, 54, 56, 52, 39]);
});

test('chalit houses go round once, and hold what lies between their borders', () => {
  const houses = chalit(112, 16);
  assert.ok(Math.abs(houses[0].middle - 112) < 1e-9 && Math.abs(houses[9].middle - 16) < 1e-9);
  assert.equal(new Set(houses.map((h) => bhavaOf(h.middle, houses))).size, 12);
  for (let l = 0; l < 360; l++) assert.notEqual(bhavaOf(l, houses), -1);
});

test('sub lords and planet states', () => {
  assert.deepEqual(subLords(0), ['Mars', 'Ketu', 'Ketu', 'Ketu']);
  assert.deepEqual(subLords(13.33), ['Mars', 'Ketu', 'Mercury', 'Saturn']);
  assert.deepEqual(states({ name: 'Sun', lon: 1, retrograde: false }, 1), { combust: false, vargottama: true, exalted: true, debilitated: false });
  assert.equal(states({ name: 'Mercury', lon: 13, retrograde: true }, 0).combust, false);
  assert.equal(states({ name: 'Mercury', lon: 13, retrograde: false }, 0).combust, true);
  assert.equal(states({ name: 'Mars', lon: 355, retrograde: false }, 5).combust, true);
});
