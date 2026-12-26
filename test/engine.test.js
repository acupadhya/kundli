import test from 'node:test';
import assert from 'node:assert/strict';
import { castChart, loadEngine, msToJd } from '../src/engine.js';
import { ashtakavarga } from '../src/jyotish.js';
import { formatOffset, localMs, parseCoordinate, parseOffset, zoneOffset } from '../src/time.js';

const swe = await loadEngine();
const names = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu'];

test('planet spacing agrees with positions stored by JHora', () => {
  // Birth details and longitudes as an early JHora wrote them, with apparent positions (the app, like
  // JHora 8, uses true ones). The ayanamsa of each is unknown, so distances from the Sun are compared.
  const APPARENT = 2 | 256 | 65536;
  const ids = [0, 1, 4, 2, 5, 3, 6, 10];
  const charts = [
    ['1856-02-12', '12:21:00', 5.6, [300.980898, 20.775442, 179.015399, 311.468883, 318.192842, 261.685734, 61.382229, 6.120816]],
    ['1912-08-08', '19:38:00', 5.5, [112.980246, 53.638040, 141.357796, 133.951795, 222.962485, 122.239615, 40.154017, 352.791606]],
    ['1863-01-12', '06:33:00', 5.9, [269.439396, 167.457261, 6.339977, 281.788615, 184.030503, 277.118934, 163.590327, 232.260043]],
  ];
  for (const [date, time, offset, stored] of charts) {
    const jd = msToJd(localMs(date, time) - offset * 36e5);
    const lon = ids.map((id) => swe.calc_ut(jd, id, APPARENT)[0]);
    names.forEach((name, i) => {
      const gap = (lon[i] - lon[0]) - (stored[i] - stored[0]);
      const off = Math.abs(((gap + 540) % 360) - 180) * 3600;
      assert.ok(off < 30, `${name} ${date} differs by ${off.toFixed(1)} arcsec`);
    });
  }
});

test('vara changes at sunrise', () => {
  const delhi = { date: '2000-01-01', offset: 5.5, lat: 28.6, lon: 77.2 }; // a Saturday
  assert.equal(castChart(swe, { ...delhi, time: '06:00:00' }).panchanga.vara, 'Friday');
  assert.equal(castChart(swe, { ...delhi, time: '09:00:00' }).panchanga.vara, 'Saturday');
});

test('polar night has no sunrise', () => {
  const { panchanga } = castChart(swe, { date: '2000-01-01', time: '12:00:00', offset: 1, lat: 78.2, lon: 15.6 });
  assert.equal(panchanga.sunrise, null);
});

test('offsets follow history', () => {
  assert.equal(zoneOffset('Asia/Kolkata', '1990-05-05', '10:00'), 5.5);
  assert.equal(zoneOffset('Asia/Kolkata', '1943-05-05', '10:00:00'), 6.5);
  assert.equal(zoneOffset('America/New_York', '2020-07-01', '00:30'), -4);
  assert.equal(zoneOffset('America/New_York', '2020-01-01', '00:30'), -5);
  assert.equal(zoneOffset('America/New_York', '2020-11-01', '01:30'), -4);
});

test('offset text round trips', () => {
  for (const t of ['+05:30', '-04:00', '+05:53:28']) assert.equal(formatOffset(parseOffset(t)), t);
  assert.ok(Number.isNaN(parseOffset('5.5')));
});

test('matches a chart read from JHora 8 with its default settings', () => {
  const chart = castChart(swe, { date: '2026-12-26', time: '10:46:02', offset: -5, lat: 42 + 12 / 60 + 10 / 3600, lon: -(71 + 41 / 60 + 10 / 3600) });
  const jhora = { // sign, degrees, minutes, seconds
    Lagna: [10, 18, 0, 37.49], Sun: [8, 10, 39, 40.42], Moon: [3, 17, 19, 59.38], Mars: [4, 14, 53, 11.74], Mercury: [8, 7, 11, 50.99],
    Jupiter: [4, 2, 30, 1.31], Venus: [6, 24, 2, 40.53], Saturn: [11, 13, 56, 8.82], Rahu: [9, 28, 54, 21.63], Ketu: [3, 28, 54, 21.63],
  };
  for (const p of chart.points) {
    const [s, d, m, sec] = jhora[p.name];
    const off = Math.abs(p.lon - (s * 30 + d + m / 60 + sec / 3600)) * 3600;
    // JHora predates current clock-drift data, which moves the 2026 Moon by about 8 arcsec.
    assert.ok(off < (p.name === 'Moon' ? 10 : 5), `${p.name} differs by ${off.toFixed(1)} arcsec`);
  }
  const near = (ms, text, seconds) => assert.ok(Math.abs(ms - Date.parse(`${text}-05:00`)) < seconds * 1000, `${new Date(ms).toISOString()} is not near ${text}`);
  near(chart.panchanga.sunrise, '2026-12-26T07:19:32', 5);
  near(chart.panchanga.sunset, '2026-12-26T16:15:21', 5);
  // Same reason: 8 arcsec of Moon is about a day of dasha.
  near(chart.dashaMs(chart.dashas[2].start), '2050-02-17T13:27:08', 26 * 3600);
  const length = chart.dashaMs(chart.dashas[3].start) - chart.dashaMs(chart.dashas[2].start);
  assert.ok(Math.abs(length - (Date.parse('2070-02-17T16:29:05Z') - Date.parse('2050-02-17T13:27:08Z'))) < 120e3);
  assert.deepEqual(chart.points.map((p) => p.karaka), ['', 'PiK', 'AmK', 'BK', 'PK', 'GK', 'AK', 'MK', 'DK', '']);
  // Ashtakavarga totals by house, from Aquarius.
  const totals = Array.from({ length: 12 }, (_, h) => ashtakavarga(chart.points).reduce((sum, r) => sum + r.signs[(10 + h) % 12], 0));
  assert.deepEqual(totals, [26, 26, 25, 38, 30, 27, 27, 30, 28, 27, 30, 23]);
});

test('coordinates in the forms people type', () => {
  for (const [text, value] of [['28.61', 28.61], ['-33.5', -33.5], ['28 37 N', 28 + 37 / 60], ['77E13', 77 + 13 / 60], ["71\u00b041'10\" W", -(71 + 41 / 60 + 10 / 3600)]]) assert.ok(Math.abs(parseCoordinate(text) - value) < 1e-9, text);
  for (const text of ['', 'abc', '28 75 N', '-28 N', '12 E 5 S']) assert.ok(Number.isNaN(parseCoordinate(text)), text);
});
