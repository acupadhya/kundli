// Pure jyotish rules. Longitudes are sidereal degrees; signs are 0 (Aries) to 11 (Pisces).
export const SIGNS = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
export const NAKSHATRAS = ['Aswini', 'Bharani', 'Krittika', 'Rohini', 'Mrigasira', 'Ardra', 'Punarvasu', 'Pushya', 'Aslesha', 'Magha', 'Purva Phalguni', 'Uttara Phalguni', 'Hasta', 'Chitra', 'Swati', 'Visakha', 'Anuradha', 'Jyeshtha', 'Moola', 'Purva Ashadha', 'Uttara Ashadha', 'Sravana', 'Dhanishtha', 'Satabhisha', 'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati'];
export const VARGAS = [
  [1, 'Rasi'], [2, 'Hora'], [3, 'Drekkana'], [4, 'Chaturthamsa'], [7, 'Saptamsa'], [9, 'Navamsa'], [10, 'Dasamsa'], [12, 'Dwadasamsa'],
  [16, 'Shodasamsa'], [20, 'Vimsamsa'], [24, 'Siddhamsa'], [27, 'Nakshatramsa'], [30, 'Trimsamsa'], [40, 'Khavedamsa'], [45, 'Akshavedamsa'], [60, 'Shashtyamsa'],
];
export const DASHA_LORDS = [['Ketu', 7], ['Venus', 20], ['Sun', 6], ['Moon', 10], ['Mars', 7], ['Rahu', 18], ['Jupiter', 16], ['Saturn', 19], ['Mercury', 17]];
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const TITHIS = ['Pratipat', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami', 'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dasami', 'Ekadasi', 'Dwadasi', 'Trayodasi', 'Chaturdasi'];
const YOGAS = ['Vishkambha', 'Priti', 'Ayushman', 'Saubhagya', 'Sobhana', 'Atiganda', 'Sukarma', 'Dhriti', 'Shoola', 'Ganda', 'Vriddhi', 'Dhruva', 'Vyaghata', 'Harshana', 'Vajra', 'Siddhi', 'Vyatipata', 'Variyan', 'Parigha', 'Siva', 'Siddha', 'Sadhya', 'Subha', 'Sukla', 'Brahma', 'Indra', 'Vaidhriti'];
const KARANAS = ['Bava', 'Balava', 'Kaulava', 'Taitila', 'Garija', 'Vanija', 'Vishti'];
const KARAKAS = ['AK', 'AmK', 'BK', 'MK', 'PiK', 'PK', 'GK', 'DK'];

export const norm = (x) => ((x % 360) + 360) % 360;

// Parashara's divisions.
export function varga(lon, n) {
  const l = norm(lon);
  const s = Math.floor(l / 30);
  const d = l - s * 30;
  const part = Math.floor((d * n) / 30);
  const odd = s % 2 === 0; // Aries is the first, so an odd, sign
  const mode = s % 3; // movable, fixed, dual
  const from = (start) => (start + part) % 12;
  switch (n) {
    case 1: return s;
    case 2: return odd === (part === 0) ? 4 : 3;
    case 3: return (s + 4 * part) % 12;
    case 4: return (s + 3 * part) % 12;
    case 7: return from(odd ? s : s + 6);
    case 9: case 27: return from(s * n);
    case 10: return from(odd ? s : s + 8);
    case 12: case 60: return from(s);
    case 16: case 45: return from([0, 4, 8][mode]);
    case 20: return from([0, 8, 4][mode]);
    case 24: return from(odd ? 4 : 3);
    case 30: {
      const spans = odd ? [[5, 0], [10, 10], [18, 8], [25, 2], [30, 6]] : [[5, 1], [12, 5], [20, 11], [25, 9], [30, 7]];
      return spans.find(([end]) => d < end)[1];
    }
    case 40: return from(odd ? 0 : 6);
    default: throw new Error(`Unknown divisional chart D-${n}`);
  }
}

export function nakshatra(lon) {
  const x = norm(lon) / (360 / 27);
  const index = Math.floor(x);
  return { index, name: NAKSHATRAS[index], pada: Math.floor((x - index) * 4) + 1, elapsed: x - index };
}

// Chara karakas: seven, or eight with Rahu, who is counted from the end of the sign because Rahu moves backwards.
export function karakas(planets, count = 8) {
  const names = count === 8 ? KARAKAS : KARAKAS.filter((k) => k !== 'PiK');
  const advance = (p) => (p.name === 'Rahu' ? 30 - (p.lon % 30) : p.lon % 30);
  const ranked = planets.filter((p) => p.name !== 'Ketu' && (count === 8 || p.name !== 'Rahu')).sort((a, b) => advance(b) - advance(a));
  return Object.fromEntries(ranked.map((p, i) => [p.name, names[i]]));
}

// Splits a period into nine, starting from its own lord. Spans are in dasha years from birth.
export function subPeriods({ lord, start, years }) {
  const first = DASHA_LORDS.findIndex(([name]) => name === lord);
  let at = start;
  return DASHA_LORDS.map((_, i) => {
    const [name, share] = DASHA_LORDS[(first + i) % 9];
    const period = { lord: name, start: at, years: (years * share) / 120 };
    at += period.years;
    return period;
  });
}

// Nine mahadashas; the first one starts before birth.
export function vimshottari(moonLon) {
  const { index, elapsed } = nakshatra(moonLon);
  const [lord, years] = DASHA_LORDS[index % 9];
  return subPeriods({ lord, start: -elapsed * years, years: 120 });
}

export const signOf = (lon) => Math.floor(norm(lon) / 30);
export const SIGN_LORDS = ['Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter'];

// Sign lord, nakshatra lord, sub lord and sub-sub lord, by dividing the nakshatra as a dasha is divided.
export function subLords(lon) {
  const { index, elapsed } = nakshatra(lon);
  const [lord, years] = DASHA_LORDS[index % 9];
  const at = elapsed * years;
  const within = (period) => subPeriods(period).findLast((p) => p.start <= at);
  const sub = within({ lord, start: 0, years });
  return [SIGN_LORDS[signOf(lon)], lord, sub.lord, within(sub).lord];
}

const COMBUST = { Moon: [12, 12], Mars: [17, 17], Mercury: [14, 12], Jupiter: [11, 11], Venus: [10, 8], Saturn: [15, 15] }; // direct, retrograde
const EXALTED = { Sun: 0, Moon: 1, Mars: 9, Mercury: 5, Jupiter: 3, Venus: 11, Saturn: 6 };
export function states(p, sunLon) {
  const sign = signOf(p.lon);
  const high = EXALTED[p.name];
  return {
    combust: p.name in COMBUST && Math.abs(norm(p.lon - sunLon + 180) - 180) <= COMBUST[p.name][+p.retrograde],
    vargottama: varga(p.lon, 9) === sign,
    exalted: sign === high,
    debilitated: high !== undefined && sign === (high + 6) % 12,
  };
}

// Bhava chalit (Sripati): each quarter between lagna and midheaven is cut in three; those points are the middles of the houses.
export function chalit(asc, mc) {
  const quarter = norm(asc - mc) / 3; // tenth to first house
  const other = 60 - quarter;
  const middles = [0, other, 2 * other, 180 - 3 * quarter, 180 - 2 * quarter, 180 - quarter].map((x) => norm(asc + x));
  middles.push(...middles.map((x) => norm(x + 180)));
  return middles.map((middle, i) => {
    const before = middles[(i + 11) % 12];
    return { middle, begin: norm(before + norm(middle - before) / 2) };
  });
}
export const bhavaOf = (lon, houses) => houses.findIndex(({ begin }, i) => norm(lon - begin) < norm(houses[(i + 1) % 12].begin - begin));

// Houses, counted from each reference point, where a planet gains a point.
const POINTS_FROM = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Lagna'];
const BINDUS = {
  Sun: ['1 2 4 7 8 9 10 11', '3 6 10 11', '1 2 4 7 8 9 10 11', '3 5 6 9 10 11 12', '5 6 9 11', '6 7 12', '1 2 4 7 8 9 10 11', '3 4 6 10 11 12'],
  Moon: ['3 6 7 8 10 11', '1 3 6 7 10 11', '2 3 5 6 9 10 11', '1 3 4 5 7 8 10 11', '1 4 7 8 10 11 12', '3 4 5 7 9 10 11', '3 5 6 11', '3 6 10 11'],
  Mars: ['3 5 6 10 11', '3 6 11', '1 2 4 7 8 10 11', '3 5 6 11', '6 10 11 12', '6 8 11 12', '1 4 7 8 9 10 11', '1 3 6 10 11'],
  Mercury: ['5 6 9 11 12', '2 4 6 8 10 11', '1 2 4 7 8 9 10 11', '1 3 5 6 9 10 11 12', '6 8 11 12', '1 2 3 4 5 8 9 11', '1 2 4 7 8 9 10 11', '1 2 4 6 8 10 11'],
  Jupiter: ['1 2 3 4 7 8 9 10 11', '2 5 7 9 11', '1 2 4 7 8 10 11', '1 2 4 5 6 9 10 11', '1 2 3 4 7 8 10 11', '2 5 6 9 10 11', '3 5 6 12', '1 2 4 5 6 7 9 10 11'],
  Venus: ['8 11 12', '1 2 3 4 5 8 9 11 12', '3 5 6 9 11 12', '3 5 6 9 11', '5 8 9 10 11', '1 2 3 4 5 8 9 10 11', '3 4 5 8 9 10 11', '1 2 3 4 5 8 9 11'],
  Saturn: ['1 2 4 7 8 10 11', '3 6 11', '3 5 6 10 11 12', '6 8 9 10 11 12', '5 6 11 12', '6 11 12', '3 5 6 11', '1 3 4 6 10 11'],
};
// Where Jagannatha Hora (after Parashara) counts differently.
const JHORA_BINDUS = {
  Moon: { 1: '1 3 6 7 9 10 11', 2: '2 3 5 6 10 11', 4: '1 2 4 7 8 10 11' },
  Venus: { 2: '3 4 6 9 11 12' },
};
// For each planet, the points in Aries to Pisces.
export function ashtakavarga(points, jhora = true) {
  const sign = Object.fromEntries(points.map((p) => [p.name, signOf(p.lon)]));
  return Object.entries(BINDUS).map(([name, lists]) => {
    const signs = Array(12).fill(0);
    lists.forEach((common, i) => (jhora && JHORA_BINDUS[name]?.[i] || common).split(' ').forEach((house) => { signs[(sign[POINTS_FROM[i]] + Number(house) - 1) % 12]++; }));
    return { name, signs };
  });
}

export function panchangaLimbs(sun, moon) {
  const elongation = norm(moon - sun);
  const limb = (x) => [Math.floor(x), 1 - (x % 1)];
  const [t, tithiLeft] = limb(elongation / 12);
  const [y, yogaLeft] = limb(norm(sun + moon) / (360 / 27));
  const [k, karanaLeft] = limb(elongation / 6);
  const tithi = t === 14 ? 'Pournami' : t === 29 ? 'Amavasya' : `${t < 15 ? 'Sukla' : 'Krishna'} ${TITHIS[t % 15]}`;
  const karana = k === 0 ? 'Kimstughna' : k >= 57 ? ['Sakuni', 'Chatushpada', 'Naga'][k - 57] : KARANAS[(k - 1) % 7];
  return { tithi: [tithi, tithiLeft], yoga: [YOGAS[y], yogaLeft], karana: [karana, karanaLeft] };
}
