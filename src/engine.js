import SwissEph from 'swisseph-wasm';
import { chalit, karakas, nakshatra, norm, panchangaLimbs, states, vimshottari, WEEKDAYS } from './jyotish.js';
import { localMs } from './time.js';

export const AYANAMSAS = { chitra: ['True Lahiri (Chitrapaksha)', 27], lahiri: ['Lahiri', 1], raman: ['Raman', 3], kp: ['Krishnamurti', 5], pushya: ['True Pushya', 29] };
// Programs differ in these conventions; each set was checked against the program it is keyed by. Saved settings hold the keys.
export const RULES = {
  jhora: { label: 'Ashta Karaka (eight karakas)', ayanamsa: 'chitra', karakas: 8, sunrise: 256 | 512, about: 'True Lahiri ayanamsa, eight chara karakas, ashtakavarga after Parashara, sunrise when the centre of the Sun is on the horizon.' },
  astrosage: { label: 'Sapta Karaka (seven karakas)', ayanamsa: 'lahiri', karakas: 7, sunrise: 0, about: 'Lahiri ayanamsa, seven chara karakas, the common ashtakavarga tables, sunrise when the edge of the Sun becomes visible.' },
};
const BODIES = [['Sun', 0], ['Moon', 1], ['Mars', 4], ['Mercury', 2], ['Jupiter', 5], ['Venus', 3], ['Saturn', 6], ['Rahu', 10]]; // 10: mean node
const OUTER = [['Uranus', 7], ['Neptune', 8], ['Pluto', 9]];
const SWIEPH = 2, TRUE_POSITION = 16, SPEED = 256, SIDEREAL = 65536;
const POSITION = SWIEPH | TRUE_POSITION | SPEED | SIDEREAL;
const RISE = 1, SET = 2; // rules.sunrise adds 256 (centre of the disc) and 512 (no refraction)
const UNIX_EPOCH_JD = 2440587.5;
const SIDEREAL_YEAR_DAYS = 365.25636;

export const msToJd = (ms) => ms / 864e5 + UNIX_EPOCH_JD;
export const jdToMs = (jd) => (jd - UNIX_EPOCH_JD) * 864e5;

let loading;
export function loadEngine() {
  loading ??= (async () => {
    const swe = new SwissEph();
    await swe.initSwissEph();
    return swe;
  })();
  loading.catch(() => { loading = undefined; });
  return loading;
}

export function castChart(swe, birth, { rules = 'jhora', ayanamsa = RULES[rules].ayanamsa } = {}) {
  const local = localMs(birth.date, birth.time);
  const ms = local - birth.offset * 36e5;
  const jd = msToJd(ms);
  swe.set_sid_mode(AYANAMSAS[ayanamsa][1], 0, 0);

  const position = ([name, id]) => {
    const [lon, , , speed] = swe.calc_ut(jd, id, POSITION);
    return { name, lon, retrograde: speed < 0, nakshatra: nakshatra(lon), karaka: '' };
  };
  const planets = BODIES.map(position);
  const outer = OUTER.map(position);
  const rahu = planets[7];
  const ketu = norm(rahu.lon + 180);
  planets.push({ name: 'Ketu', lon: ketu, retrograde: true, nakshatra: nakshatra(ketu), karaka: '' });
  const roles = karakas(planets, RULES[rules].karakas);
  for (const p of planets) p.karaka = roles[p.name] ?? '';
  const [asc, mc] = swe.houses_ex(jd, SIDEREAL, birth.lat, birth.lon, 'W').ascmc;
  const lagna = { name: 'Lagna', lon: asc, retrograde: false, nakshatra: nakshatra(asc), karaka: '' };
  for (const p of [lagna, ...planets, ...outer]) Object.assign(p, states(p, planets[0].lon));

  // Sunrise and sunset of the local calendar day; null where the sun does not rise or set.
  const midnight = Math.floor(local / 864e5) * 864e5;
  const startJd = msToJd(midnight - birth.offset * 36e5);
  const event = (kind) => {
    const t = swe.rise_trans(startJd, 0, '', SWIEPH, kind | RULES[rules].sunrise, [birth.lon, birth.lat, 0], 0, 0)?.[0];
    return t && t < startJd + 1 ? t : null;
  };
  const sunrise = event(RISE);
  const sunset = event(SET);
  // The Hindu weekday begins at sunrise.
  const day = new Date(midnight).getUTCDay();
  const vara = WEEKDAYS[sunrise && jd < sunrise ? (day + 6) % 7 : day];

  const [sun, moon] = planets;
  // A dasha year is the time the sidereal Sun takes to go once round, so a date is found from where the Sun must be.
  const dashaMs = (years) => {
    let t = jd + years * SIDEREAL_YEAR_DAYS;
    for (let i = 0; i < 4; i++) {
      const now = swe.calc_ut(t, 0, POSITION);
      t += (norm(sun.lon + years * 360 - now[0] + 180) - 180) / now[3];
    }
    return jdToMs(t);
  };
  return {
    ms, points: [lagna, ...planets], outer, houses: chalit(asc, mc), ayanamsa: swe.get_ayanamsa_ut(jd),
    dashas: vimshottari(moon.lon), dashaMs,
    panchanga: { ...panchangaLimbs(sun.lon, moon.lon), nakshatra: [moon.nakshatra.name, 1 - moon.nakshatra.elapsed], vara, sunrise: sunrise && jdToMs(sunrise), sunset: sunset && jdToMs(sunset) },
  };
}

// The sky over a place at any moment, for finding muhurats.
export function almanac(swe, { lat, lon }, { rules, ayanamsa }) {
  swe.set_sid_mode(AYANAMSAS[ayanamsa][1], 0, 0);
  const ids = Object.fromEntries(BODIES);
  const place = (name, ms) => swe.calc_ut(msToJd(ms), ids[name], POSITION);
  const longitude = (name, ms) => (name === 'Ketu' ? norm(place('Rahu', ms)[0] + 180) : place(name, ms)[0]);
  const event = (kind) => (midnight) => {
    const jd = msToJd(midnight);
    const t = swe.rise_trans(jd, 0, '', SWIEPH, kind | RULES[rules].sunrise, [lon, lat, 0], 0, 0)?.[0];
    return t && t < jd + 1 ? jdToMs(t) : null;
  };
  return {
    lon: longitude, sunrise: event(RISE), sunset: event(SET),
    lagna: (ms) => swe.houses_ex(msToJd(ms), SIDEREAL, lat, lon, 'W').ascmc[0],
    combust: (name, ms) => { const [at, , , speed] = place(name, ms); return states({ name, lon: at, retrograde: speed < 0 }, longitude('Sun', ms)).combust; },
  };
}
