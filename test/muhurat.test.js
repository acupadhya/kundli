import test from 'node:test';
import assert from 'node:assert/strict';
import { almanac, castChart, loadEngine } from '../src/engine.js';
import { nakshatra } from '../src/jyotish.js';
import { manglik, matchKundlis, YONI_POINTS } from '../src/match.js';
import { finder, OCCASIONS } from '../src/muhurat.js';

const swe = await loadEngine();
const star = 360 / 27;
const person = (moon, mars = 45, lagna = 5) => [{ name: 'Lagna', lon: lagna }, { name: 'Moon', lon: moon, nakshatra: nakshatra(moon) }, { name: 'Mars', lon: mars }];
const points = (m) => Object.fromEntries(m.kootas.map((k) => [k.name, k.points]));

test('the yoni table reads the same both ways and gives 4 to the same animal', () => {
  YONI_POINTS.forEach((row, i) => { assert.equal(row.length, 14); [...row].forEach((x, j) => assert.equal(x, YONI_POINTS[j][i], `${i} ${j}`)); assert.equal(row[i], '4'); });
});

test('the eight kootas', () => {
  // Bride Rohini 1 in Taurus, groom Magha 1 in Leo.
  const m = matchKundlis(person(3 * star + 1), person(9 * star + 1));
  assert.deepEqual(points(m), { Varna: 1, Vashya: 0, Tara: 1.5, Yoni: 1, 'Graha Maitri': 0, Gana: 0, Bhakoot: 7, Nadi: 0 });
  assert.equal(m.total, 10.5);
  assert.equal(m.verdict, 'Not recommended');
  // The same star in another pada: Nadi dosha that is held to cancel.
  const same = matchKundlis(person(3 * star + 1), person(3 * star + 5));
  assert.deepEqual([same.total, same.verdict, same.concerns], [28, 'Good match', []]);
  // Aries and Scorpio are 6/8 but share Mars as lord.
  assert.match(matchKundlis(person(1), person(220)).kootas[6].note, /6\/8.*same lord/);
});

test('manglik from the lagna and the Moon', () => {
  assert.deepEqual(manglik(person(5, 185)).from, [['lagna', 7], ['Moon', 7]]);
  assert.equal(manglik(person(5, 65)).is, false);
  assert.match(manglik(person(5, 275, 185)).eased, /Capricorn/);
});

const delhi = almanac(swe, { lat: 28.6358, lon: 77.2245 }, { rules: 'astrosage', ayanamsa: 'lahiri' });
const on = (occasion, date, people) => finder(delhi, occasion, people)(Date.parse(`${date}T00:00:00Z`) - 5.5 * 36e5, new Date(`${date}T00:00:00Z`).getUTCDay());

test('days agree with a published almanac for New Delhi', () => {
  // Drik Panchang, vehicle purchase and marriage dates for 2027.
  const jan1 = on('vehicle', '2027-01-01');
  assert.ok(Math.abs(Math.min(...jan1.windows.map((w) => w.start)) - Date.parse('2027-01-01T13:09:00+05:30')) < 6 * 6e4); // Chitra begins
  assert.match(on('vehicle', '2027-01-02').why, /Saturday/);
  assert.ok(on('marriage', '2027-01-15').windows.length);
  assert.match(on('marriage', '2027-01-05').why, /Sagittarius/);
  assert.match(on('vehicle', '2026-06-04').why, /Leap month/);
  assert.match(on('marriage', '2026-08-20').why, /Chaturmas/);
  assert.match(on('marriage', '2026-01-20').why, /Venus/);
});

test('no window touches a barred time, and each says why', () => {
  const moon = castChart(swe, { date: '1990-05-05', time: '10:00:00', offset: 5.5, lat: 28.6, lon: 77.2 }).points[2].lon;
  for (const occasion of Object.keys(OCCASIONS)) {
    const day = finder(delhi, occasion, [{ name: 'Asha', moon }]);
    let count = 0;
    for (let t = Date.parse('2027-01-01T00:00:00Z'); t < Date.parse('2028-01-01T00:00:00Z'); t += 864e5) {
      const { windows, why } = day(t - 5.5 * 36e5, new Date(t).getUTCDay());
      assert.ok(windows.length || why);
      for (const w of windows) {
        count++;
        assert.ok(w.end - w.start >= 12e5 && w.score >= 0 && w.score <= 100 && w.reasons.length > 6);
        for (const [name, a, b] of w.barred) assert.ok(w.end <= a + 1 || w.start >= b - 1, `${occasion} ${name} ${new Date(w.start).toISOString()}`);
      }
    }
    assert.ok(count > 5, `${occasion} has ${count} in a year`);
  }
});
