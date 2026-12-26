import test from 'node:test';
import assert from 'node:assert/strict';
import { dashaSystems } from '../src/jyotish.js';

const star = 360 / 27;
const sky = (moon, more = {}, lagna = 5) => {
  const at = { Sun: 100, Moon: moon, Mars: 15, Mercury: 95, Jupiter: 245, Venus: 40, Saturn: 280, Rahu: 130, Ketu: 310, ...more };
  return [{ name: 'Lagna', lon: lagna }, ...Object.entries(at).map(([name, lon]) => ({ name, lon }))];
};
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);
const names = (list) => list.map((p) => p.lord.split(' ')[0]);

test('yogini starts by the nakshatra, runs 36 years and repeats', () => {
  const { periods, parts } = dashaSystems(sky(star / 2)).yogini; // middle of Aswini
  assert.deepEqual(names(periods.slice(0, 8)), ['Bhramari', 'Bhadrika', 'Ulka', 'Siddha', 'Sankata', 'Mangala', 'Pingala', 'Dhanya']);
  close(periods[0].start, -2);
  close(periods[8].start, 34);
  assert.deepEqual([periods[0].years, periods[8].name], [4, 'Bhramari (Mars), round 2']);
  assert.equal(new Set(periods.map((p) => p.name)).size, periods.length);
  assert.equal(names(dashaSystems(sky(5.5 * star)).yogini.periods)[0], 'Mangala'); // Ardra
  const inner = parts(periods[8]);
  assert.equal(names(inner)[0], 'Bhramari');
  close(inner[0].years, 16 / 36);
  close(inner.at(-1).start + inner.at(-1).years, 38);
});

test('ashtottari counts from Ardra, with Abhijit in the part of Saturn', () => {
  const first = (nakshatras) => dashaSystems(sky(nakshatras * star)).ashtottari.periods[0];
  for (const [at, lord] of [[5.01, 'Sun'], [9.1, 'Moon'], [12.1, 'Mars'], [16.1, 'Mercury'], [19.1, 'Saturn'], [21.9, 'Saturn'], [22.1, 'Jupiter'], [25.1, 'Rahu'], [1.9, 'Rahu'], [2.1, 'Venus'], [4.9, 'Venus']]) assert.equal(first(at).lord, lord, `nakshatra ${at}`);
  close(first(20.75).start, -5); // Abhijit begins half way through the ten years of Saturn
  close(first(0).start, -6); // Aswini is the third of four under Rahu
});

test('char dasha follows the signs and the distance of their lords', () => {
  const { periods, parts } = dashaSystems(sky(75)).char; // Aries lagna: ninth is Sagittarius, so forward
  const years = Object.fromEntries(periods.slice(0, 12).map((p) => [p.lord, p.years]));
  assert.deepEqual(names(periods).slice(0, 3), ['Aries', 'Taurus', 'Gemini']);
  assert.equal(periods[0].start, 0);
  assert.equal(years.Aries, 12); // Mars in Aries
  assert.equal(years.Taurus, 12); // Venus in Taurus
  assert.equal(years.Gemini, 1); // Mercury in Cancer, forward
  assert.equal(years.Cancer, 1); // Moon in Gemini, backward
  assert.equal(years.Leo, 1); // Sun in Cancer, backward
  assert.equal(years.Aquarius, 1); // Saturn in Capricorn is alone, as is Rahu in Leo; Saturn and Rahu stand 10 degrees in
  assert.deepEqual(names(parts(periods[0])), ['Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces', 'Aries']);
  assert.deepEqual(names(dashaSystems(sky(75, {}, 35)).char.periods).slice(0, 3), ['Taurus', 'Aries', 'Pisces']); // ninth is Capricorn, so backward
  const scorpio = (more) => dashaSystems(sky(75, more)).char.periods.find((p) => p.lord === 'Scorpio').years;
  assert.equal(scorpio({ Mars: 215, Ketu: 216 }), 12); // both lords there
  assert.equal(scorpio({ Mars: 215, Ketu: 310 }), 3); // Mars there, so Ketu in Aquarius counts
  assert.equal(scorpio({ Mars: 101, Ketu: 310 }), 8); // Mars in company in Cancer
});
