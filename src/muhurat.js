// Finds good times for an occasion and says why. The rules are the common North Indian ones; almanacs differ on details.
import { TARAS } from './match.js';
import { NAKSHATRAS, norm, panchangaLimbs, signOf, SIGNS, WEEKDAYS } from './jyotish.js';

const MIN = 6e4, HOUR = 36e5, DAY = 864e5, STEP = 5 * MIN;
const stars = (text) => new Set(text.split(' ').map(Number)); // nakshatras from 0, Aswini
const FIXED = [1, 4, 7, 10], MOVABLE = [0, 3, 6, 9], DUAL = [2, 5, 8, 11];
const USUAL = [2, 3, 5, 7, 10, 11, 12, 13];
const HOME_MONTHS = [1, 2, 7, 8, 10, 11]; // lunar months that end at new moon, Chaitra is 0
// stars, tithis (1 to 15 of either half) and days are required, and notNew leaves out the tithi just after new moon; a lagna in the list is preferred.
export const OCCASIONS = {
  vehicle: { label: 'Buying a car or other vehicle', stars: stars('3 4 6 7 12 13 14 16 21 22 23 26'), tithis: [1, 3, 5, 6, 8, 10, 11, 13, 15], notNew: true, days: [0, 1, 3, 4, 5], lagna: [...MOVABLE, ...DUAL], lagnaWhy: 'movable and dual signs suit things that travel' },
  property: { label: 'Buying or registering property', stars: stars('4 6 8 9 10 15 16 18 19 24 26'), tithis: [1, 2, 3, 5, 6, 7, 8, 10, 11, 12, 13, 15], days: [4, 5], lagna: FIXED, lagnaWhy: 'fixed signs suit what should last' },
  home: { label: 'Griha pravesh (entering a new home)', stars: stars('3 4 11 13 16 20 25 26'), tithis: [1, 2, 3, 5, 7, 10, 11, 13], notNew: true, days: [1, 3, 4, 5, 6], lagna: FIXED, lagnaWhy: 'fixed signs suit settling down', months: HOME_MONTHS, visible: true },
  foundation: { label: 'Bhoomi pujan (starting to build)', stars: stars('3 4 7 11 12 13 14 16 20 22 23 25 26'), tithis: [2, 3, 5, 7, 10, 11, 13], days: [1, 3, 4, 5, 6], lagna: FIXED, lagnaWhy: 'fixed signs suit what should stand', months: HOME_MONTHS, visible: true },
  marriage: { label: 'Marriage', two: true, night: true, stars: stars('3 4 9 11 12 14 16 18 20 25 26'), tithis: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], days: [0, 1, 2, 3, 4, 5, 6], best: [1, 3, 4, 5], lagna: [1, 2, 3, 5, 6, 8, 11], lagnaWhy: 'signs of gentle planets suit a wedding', suns: [0, 1, 2, 7, 9, 10], chaturmas: true, visible: true },
  engagement: { label: 'Engagement', two: true, stars: stars('2 3 4 9 10 11 12 14 16 18 19 20 21 22 24 25 26'), tithis: USUAL, days: [0, 1, 3, 4, 5], lagna: [1, 2, 3, 5, 6, 8, 11], lagnaWhy: 'signs of gentle planets suit a promise', kharmas: true, visible: true },
  business: { label: 'Opening a shop or business', stars: stars('0 3 4 6 7 11 12 13 16 20 25 26'), tithis: USUAL, days: [1, 3, 4, 5], lagna: [...FIXED, 2, 5], lagnaWhy: 'fixed signs suit lasting trade, and the signs of Mercury suit dealing' },
  job: { label: 'Starting a new job', stars: stars('0 3 4 7 11 12 13 16 20 25 26'), tithis: USUAL, days: [0, 1, 3, 4, 5], lagna: [...FIXED, 2, 5], lagnaWhy: 'fixed signs suit a steady post' },
  gold: { label: 'Buying gold or valuables', stars: stars('0 3 4 6 7 11 12 13 14 16 20 21 22 25 26'), tithis: [2, 3, 5, 7, 8, 10, 11, 12, 13, 15], days: [0, 1, 3, 4, 5], lagna: FIXED, lagnaWhy: 'fixed signs suit wealth that stays' },
  travel: { label: 'Starting a journey', stars: stars('0 4 6 7 12 16 21 22 26'), tithis: USUAL, days: [0, 1, 3, 4, 5], lagna: [...MOVABLE, ...DUAL], lagnaWhy: 'movable signs suit travel' },
  study: { label: 'Starting studies', stars: stars('0 4 5 6 7 12 13 14 21 22 23 26'), tithis: [2, 3, 5, 6, 10, 11, 12, 13], days: [0, 3, 4, 5], lagna: DUAL, lagnaWhy: 'dual signs, of Mercury and Jupiter, suit learning' },
  naming: { label: 'Naming a child', stars: stars('0 3 4 6 7 11 12 13 14 16 20 21 22 23 25 26'), tithis: USUAL, days: [1, 3, 4, 5], lagna: [1, 2, 3, 5, 6, 8, 11], lagnaWhy: 'signs of gentle planets suit a child' },
  mundan: { label: 'Mundan (first haircut)', stars: stars('0 4 6 7 12 13 14 17 21 22 23 26'), tithis: [2, 3, 5, 7, 10, 11, 13], days: [1, 3, 4, 5], lagna: [1, 2, 3, 5, 6, 8, 11], lagnaWhy: 'signs of gentle planets suit a child', kharmas: true, chaturmas: true, visible: true },
  general: { label: 'Any other important work', stars: stars('0 3 4 6 7 11 12 13 14 16 20 21 22 23 25 26'), tithis: USUAL, days: [0, 1, 3, 4, 5], lagna: [...FIXED, ...DUAL], lagnaWhy: 'fixed and dual signs give steady results' },
};

export const MONTHS = ['Chaitra', 'Vaishakha', 'Jyeshtha', 'Ashadha', 'Sravana', 'Bhadrapada', 'Ashwina', 'Kartika', 'Margashirsha', 'Pausha', 'Magha', 'Phalguna'];
const TITHI_KIND = { 1: 'a Nanda tithi, of joy', 2: 'a Bhadra tithi, of well-being', 3: 'a Jaya tithi, of success', 4: 'a Rikta tithi, held to be empty', 0: 'a Purna tithi, of fulfilment' };
const NATURES = [
  [stars('3 11 20 25'), 'fixed, so what begins now lasts'], [stars('6 14 21 22 23'), 'movable, good for vehicles, travel and change'], [stars('0 7 12'), 'light and swift, good for trade, learning and quick success'],
  [stars('4 13 16 26'), 'gentle, good for friendship, joy and new things'], [stars('2 15'), 'mixed'], [stars('5 8 17 18'), 'sharp'], [stars('1 9 10 19 24'), 'fierce'],
];
const DAY_WHY = ['the day of the Sun, of authority and health', 'the day of the Moon, of comfort and care', 'the day of Mars, of force', 'the day of Mercury, of trade and learning', 'the day of Jupiter, of growth and blessing', 'the day of Venus, of comfort, beauty and vehicles', 'the day of Saturn, of lasting things'];
// Eighths of the day, from sunrise, on Sunday to Saturday.
const EIGHTHS = { 'Rahu Kaal': [8, 2, 7, 5, 6, 4, 3], Yamaganda: [5, 4, 3, 2, 1, 7, 6], Gulika: [7, 6, 5, 4, 3, 2, 1] };
const SARVARTHA = ['12 18 11 20 25 7 0', '21 3 4 7 16', '0 25 2 8', '3 16 12 2 4', '26 16 0 6 7', '26 16 0 6 21', '21 3 14'].map(stars);
const ROUGH_YOGAS = new Set(['Vishkambha', 'Atiganda', 'Shoola', 'Ganda', 'Vyaghata', 'Vajra', 'Parigha']);
const SHOOLA = ['west', 'east', 'north', 'north', 'south', 'west', 'east'];
// From the nearer of Rahu and Ketu.
const nodeGap = (moon, rahu) => { const away = norm(moon - rahu) % 180; return Math.min(away, 180 - away); };
const nth = (n) => `${n}${{ 1: 'st', 2: 'nd', 3: 'rd' }[n] ?? 'th'}`;

// The lunar month from new moon to new moon. A month in which the Sun enters no new sign is a leap month.
function lunarMonth(sky, ms) {
  const phase = (t) => norm(sky.lon('Moon', t) - sky.lon('Sun', t));
  const newMoon = (t) => { for (let i = 0; i < 6; i++) t -= ((norm(phase(t) + 180) - 180) / 12.19) * DAY; return t; };
  const from = newMoon(ms - (phase(ms) / 12.19) * DAY);
  const to = newMoon(from + 29.53 * DAY);
  const sign = signOf(sky.lon('Sun', from));
  return { to, index: (sign + 1) % 12, leap: sign === signOf(sky.lon('Sun', to)) };
}

// sky gives places in the sky, as almanac() in engine.js does. people: [{ name, moon }], their Moon at birth.
export function finder(sky, occasion, people = []) {
  const rule = OCCASIONS[occasion];
  let month;
  // What rules out a whole day.
  function closed(noon, weekday) {
    if (!rule.days.includes(weekday)) return `${WEEKDAYS[weekday]} is not used for this`;
    if (!month || noon >= month.to || noon < month.to - 30 * DAY) month = lunarMonth(sky, noon);
    const tithi = Math.floor(norm(sky.lon('Moon', noon) - sky.lon('Sun', noon)) / 12) + 1;
    if (month.leap) return `Leap month (Adhika ${MONTHS[month.index]})`;
    if (month.index === 5 && tithi > 15) return 'Pitru Paksha, the fortnight for ancestors';
    const at = month.index * 30 + tithi;
    if (rule.chaturmas && at >= 3 * 30 + 11 && at < 7 * 30 + 11) return 'Chaturmas, the four months of rest';
    const sun = signOf(sky.lon('Sun', noon));
    if (rule.suns && !rule.suns.includes(sun)) return `The Sun is in ${SIGNS[sun]}, a month not used for weddings`;
    if (rule.kharmas && [8, 11].includes(sun)) return `Kharmas: the Sun is in ${SIGNS[sun]}`;
    if (rule.months && !rule.months.includes(month.index)) return `The month of ${MONTHS[month.index]} is not used for this`;
    // Three days on each side stand for the infancy and old age of the planet.
    if (rule.visible) for (const name of ['Venus', 'Jupiter']) if ([-3, 0, 3].some((d) => sky.combust(name, noon + d * DAY))) return `${name} is too near the Sun to be seen`;
    return '';
  }

  // midnight: when the day begins there. Gives { windows, why }: good times, or why there are none.
  return function day(midnight, weekday) {
    const rise = sky.sunrise(midnight), set = sky.sunset(midnight), next = sky.sunrise(midnight + DAY);
    if (!rise || !set || !next || set <= rise) return { windows: [], why: 'The Sun does not both rise and set here' };
    const noon = (rise + set) / 2;
    const why = closed(noon, weekday);
    if (why) return { windows: [], why };
    const eighth = (set - rise) / 8, end = rule.night ? next : set;
    const barred = Object.entries(EIGHTHS).map(([name, parts]) => [name, rise + (parts[weekday] - 1) * eighth, rise + parts[weekday] * eighth]);
    // The Sun and Moon by the hour, and evenly between.
    const hours = [];
    for (let t = rise; t < end + HOUR; t += HOUR) hours.push([sky.lon('Sun', t), sky.lon('Moon', t)]);
    const at = (t, i) => { const x = (t - rise) / HOUR, n = Math.floor(x); return norm(hours[n][i] + (x - n) * (norm(hours[n + 1][i] - hours[n][i] + 180) - 180)); };

    const missed = new Map(), runs = [];
    let run;
    for (let t = rise; t < end; t += STEP) {
      const sun = at(t, 0), moon = at(t, 1);
      const star = Math.floor(moon / (360 / 27)), tithi = Math.floor(norm(moon - sun) / 12) + 1;
      const limbs = panchangaLimbs(sun, moon);
      const bar = barred.find(([, a, b]) => t + STEP > a && t < b);
      const no = !rule.stars.has(star) ? `${NAKSHATRAS[star]} nakshatra does not suit this`
        : tithi === 30 || (rule.notNew && tithi === 1) || !rule.tithis.includes((tithi - 1) % 15 + 1) ? `${limbs.tithi[0]} tithi does not suit this`
          : tithi === 15 && nodeGap(moon, sky.lon('Rahu', t)) < 12 ? 'An eclipse of the Moon is possible'
            : ['Vyatipata', 'Vaidhriti'].includes(limbs.yoga[0]) ? `${limbs.yoga[0]} yoga`
              : limbs.karana[0] === 'Vishti' ? 'Bhadra (Vishti karana)'
                : people.some((p) => (signOf(moon) - signOf(p.moon) + 12) % 12 === 7) ? `The Moon is 8th from the Moon sign of ${people.find((p) => (signOf(moon) - signOf(p.moon) + 12) % 12 === 7).name}`
                  : bar ? bar[0] : '';
      if (no) { missed.set(no, (missed.get(no) ?? 0) + 1); run = undefined; continue; }
      const lagna = signOf(sky.lagna(t));
      const key = [star, tithi, lagna, limbs.yoga[0]].join();
      if (run?.key !== key) runs.push(run = { key, start: t, star, tithi, limbs, lagna, moon: signOf(moon) });
      run.end = Math.min(t + STEP, end);
    }
    const windows = runs.filter((r) => r.end - r.start >= 20 * MIN).map((r) => ({ start: r.start, end: r.end, ...judgeTime(r) })).sort((a, b) => b.score - a.score);
    const [most] = [...missed].sort((a, b) => b[1] - a[1]);
    return { windows, why: windows.length ? '' : most?.[0] ?? 'Good times are too short' };

    function judgeTime(r) {
      const reasons = [];
      let got = 0, most = 0;
      const say = (part, whole, what, text) => { got += part; most += whole; reasons.push({ good: part > 0, what, text }); };
      const number = (r.tithi - 1) % 15 + 1, bright = r.tithi <= 15;
      say(3, 3, `${NAKSHATRAS[r.star]} nakshatra`, `It is approved for this. By nature it is ${NATURES.find(([set]) => set.has(r.star))[1]}.`);
      say(number % 5 === 4 ? -1 : 2, 2, `${r.limbs.tithi[0]} tithi`, `It is ${TITHI_KIND[number % 5]}.`);
      if (bright || r.tithi > 25) say(bright ? 1 : -1, 1, bright ? 'Growing Moon' : 'Weak Moon', bright ? 'The bright half of the month supports growth.' : 'The Moon is close to new and gives little support.');
      else most += 1;
      const goodDay = !rule.best || rule.best.includes(weekday);
      say(goodDay ? 2 : -1, 2, WEEKDAYS[weekday], `It is ${DAY_WHY[weekday]}.${goodDay ? '' : ' It is allowed, but others are preferred.'}`);
      const fits = rule.lagna.includes(r.lagna);
      say(fits ? 3 : -1, 3, `${SIGNS[r.lagna]} lagna`, fits ? `It is rising during this time, and ${rule.lagnaWhy}.` : `It is rising during this time. For this work ${rule.lagnaWhy}, and this is not one of them.`);

      const middle = (r.start + r.end) / 2;
      const house = (name) => (signOf(sky.lon(name, middle)) - r.lagna + 12) % 12 + 1;
      const helpers = ['Jupiter', 'Venus'].filter((name) => [1, 4, 5, 7, 9, 10].includes(house(name)));
      most += 2;
      if (helpers.length) say(helpers.length, 0, `${helpers.join(' and ')} well placed`, `${helpers.map((name) => `${name} is in the ${nth(house(name))} house`).join(' and ')} from the lagna, which protects the work.`);
      const harsh = ['Sun', 'Mars', 'Saturn', 'Rahu', 'Ketu'];
      for (const [number, sense] of [[8, 'the house of obstacles'], ...(occasion === 'marriage' ? [[7, 'the house of the partner']] : [])]) {
        const there = harsh.filter((name) => house(name) === number);
        say(there.length ? -1 : 1, 1, there.length ? `${there.join(' and ')} in the ${nth(number)} house` : `${nth(number)} house clear`, there.length ? `This is ${sense}, so harsh planets are better elsewhere.` : `No harsh planet is in ${sense}.`);
      }
      if (ROUGH_YOGAS.has(r.limbs.yoga[0])) say(-1, 0, `${r.limbs.yoga[0]} yoga`, 'It is one of the rough yogas. Its first part is best left out.');
      if (SARVARTHA[weekday].has(r.star)) say(2, 0, 'Sarvartha Siddhi yoga', `${WEEKDAYS[weekday]} with ${NAKSHATRAS[r.star]} is held to bring success in every work.`);
      const fifteenth = (set - rise) / 15;
      if (weekday !== 3 && r.start < noon + fifteenth / 2 && r.end > noon - fifteenth / 2) say(1, 0, 'Abhijit muhurat', 'The time around midday overcomes many faults.');

      for (const p of people) {
        const moonHouse = (r.moon - signOf(p.moon) + 12) % 12 + 1;
        const kind = [1, 3, 6, 7, 10, 11].includes(moonHouse) ? 2 : [4, 12].includes(moonHouse) ? -1 : 1;
        say(kind, 2, `Chandra bala for ${p.name}`, `The Moon is ${nth(moonHouse)} from the Moon sign of ${p.name}: ${{ 2: 'strong', 1: 'fair', '-1': 'weak' }[kind]}.`);
        const tara = (r.star - Math.floor(norm(p.moon) / (360 / 27)) + 27) % 9;
        const poor = [2, 4, 6].includes(tara);
        say(poor ? -1 : tara ? 2 : 1, 2, `Tara bala for ${p.name}`, `${TARAS[tara]} tara, counted from the birth star: ${poor ? 'weak' : tara ? 'good' : 'fair'}.`);
      }
      if (rule.visible) say(1, 1, 'Jupiter and Venus visible', 'Neither is hidden by the Sun, as this occasion needs.');
      say(1, 1, 'Free of the bad times', `It avoids ${barred.map(([name]) => name).join(', ')}, Bhadra, and the Vyatipata and Vaidhriti yogas.`);
      if (occasion === 'travel') reasons.push({ good: false, what: `Not to the ${SHOOLA[weekday]}`, text: `On ${WEEKDAYS[weekday]} Disha Shool lies in the ${SHOOLA[weekday]}. Choose another day to set out that way.` });
      const score = Math.max(0, Math.min(100, Math.round((100 * got) / most)));
      return { score, rating: score >= 85 ? 'Excellent' : score >= 65 ? 'Very good' : score >= 45 ? 'Good' : 'Usable', reasons, barred };
    }
  };
}
