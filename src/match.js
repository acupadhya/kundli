// Kundli matching by the eight kootas of North India, 36 points, and the Manglik check.
import { NAKSHATRAS, SIGN_LORDS, signOf, SIGNS } from './jyotish.js';

const VARNAS = ['Shudra', 'Vaishya', 'Kshatriya', 'Brahmin'];
const VARNA = [2, 1, 0, 3]; // by element: fire, earth, air, water
const VASHYAS = ['Chatushpada', 'Manava', 'Jalachara', 'Vanachara', 'Keeta'];
// Rows: bride. Columns: groom. Printed tables differ by up to a point in a few of these places.
const VASHYA_POINTS = [[2, 1, 1, 0, 1], [1, 2, 0.5, 0, 1], [1, 0.5, 2, 1, 1], [0, 0, 1, 2, 0], [1, 1, 1, 0, 2]];
function vashya(lon) {
  const sign = signOf(lon), late = lon % 30 >= 15;
  if (sign === 8) return late ? 0 : 1;
  if (sign === 9) return late ? 2 : 0;
  return [0, 0, 1, 2, 3, 1, 1, 4, 0, 0, 1, 2][sign];
}
const YONIS = ['Horse', 'Elephant', 'Sheep', 'Serpent', 'Dog', 'Cat', 'Rat', 'Cow', 'Buffalo', 'Tiger', 'Deer', 'Monkey', 'Mongoose', 'Lion'];
const YONI = [0, 1, 2, 3, 3, 4, 5, 2, 5, 6, 6, 7, 8, 9, 8, 9, 10, 10, 4, 11, 12, 11, 13, 0, 13, 7, 1];
export const YONI_POINTS = ['42232221013321', '24332222312320', '23421213312031', '33242111122202', '22124212210211', '22212402213321', '22111042222212', '12312224303221', '03312223412221', '11121120141121', '32220323214221', '33022322212432', '22301212222342', '10121121111224'];
const GANAS = ['Deva', 'Manushya', 'Rakshasa'];
const GANA = '012101002211020202211022110';
const GANA_POINTS = [[6, 5, 1], [6, 6, 0], [0, 0, 6]]; // rows: bride, columns: groom
const NADIS = ['Aadi', 'Madhya', 'Antya'];
const NADI = '012210';
const FRIENDS = { Sun: ['Moon', 'Mars', 'Jupiter'], Moon: ['Sun', 'Mercury'], Mars: ['Sun', 'Moon', 'Jupiter'], Mercury: ['Sun', 'Venus'], Jupiter: ['Sun', 'Moon', 'Mars'], Venus: ['Mercury', 'Saturn'], Saturn: ['Mercury', 'Venus'] };
const ENEMIES = { Sun: ['Venus', 'Saturn'], Moon: [], Mars: ['Mercury'], Mercury: ['Moon'], Jupiter: ['Mercury', 'Venus'], Venus: ['Sun', 'Moon'], Saturn: ['Sun', 'Moon', 'Mars'] };
const regard = (a, b) => (a === b || FRIENDS[a].includes(b) ? 2 : ENEMIES[a].includes(b) ? 0 : 1);
const MAITRI = { 4: 5, 3: 4, 2: 3, 1: 0.5, 0: 0 }; // by the sum of both regards; friend with enemy is 1

const planet = (points, name) => points.find((p) => p.name === name);
// Mars in 1, 4, 7, 8 or 12 from the lagna or the Moon.
export function manglik(points) {
  const mars = signOf(planet(points, 'Mars').lon);
  const from = ['Lagna', 'Moon'].map((name) => [name === 'Lagna' ? 'lagna' : name, ((mars - signOf(planet(points, name).lon) + 12) % 12) + 1]).filter(([, house]) => [1, 4, 7, 8, 12].includes(house));
  return { is: from.length > 0, from, eased: from.length > 0 && [0, 7, 9].includes(mars) ? `Mars is strong in ${SIGNS[mars]}, which many hold removes the dosha.` : '' };
}

// bride and groom: the points of their charts.
export function matchKundlis(bride, groom) {
  const [b, g] = [bride, groom].map((points) => {
    const { lon, nakshatra } = planet(points, 'Moon');
    return { lon, sign: signOf(lon), star: nakshatra.index, pada: nakshatra.pada };
  });
  const both = (f) => [f(b), f(g)];
  const kootas = [];
  const add = (name, max, [ofBride, ofGroom], points, about, note = '') => kootas.push({ name, max, bride: ofBride, groom: ofGroom, points, about, note });

  const [vb, vg] = both((x) => VARNA[x.sign % 4]);
  add('Varna', 1, [VARNAS[vb], VARNAS[vg]], vg >= vb ? 1 : 0, 'Outlook and work.');

  const [sb, sg] = both((x) => vashya(x.lon));
  add('Vashya', 2, [VASHYAS[sb], VASHYAS[sg]], VASHYA_POINTS[sb][sg], 'Attraction and influence on each other.');

  const count = (from, to) => ((to.star - from.star + 27) % 27) % 9 + 1;
  const taras = [count(g, b), count(b, g)];
  add('Tara', 3, taras.map((t) => TARAS[t - 1]), taras.reduce((sum, t) => sum + (BAD_TARAS.includes(t) ? 0 : 1.5), 0), 'Health and good fortune, by counting from one birth star to the other.');

  const [yb, yg] = both((x) => YONI[x.star]);
  const yoni = Number(YONI_POINTS[yb][yg]);
  add('Yoni', 4, [YONIS[yb], YONIS[yg]], yoni, 'Physical closeness.', yoni === 0 ? 'These two animals are enemies.' : '');

  const [lb, lg] = both((x) => SIGN_LORDS[x.sign]);
  const regards = [regard(lb, lg), regard(lg, lb)];
  const friends = regards[0] === 2 && regards[1] === 2;
  const maitri = regards.includes(0) && regards.includes(2) ? 1 : MAITRI[regards[0] + regards[1]];
  add('Graha Maitri', 5, [lb, lg], maitri, 'Friendship of mind, from the lords of the Moon signs.');

  const [nb, ng] = both((x) => Number(GANA[x.star]));
  const gana = GANA_POINTS[nb][ng];
  add('Gana', 6, [GANAS[nb], GANAS[ng]], gana, 'Temperament.', gana < 5 && maitri >= 4 ? 'Many set Gana dosha aside when the Moon sign lords are friends, as here.' : '');

  const apart = (g.sign - b.sign + 12) % 12 + 1, back = (b.sign - g.sign + 12) % 12 + 1;
  const pair = [Math.min(apart, back), Math.max(apart, back)].join('/');
  const clash = ['2/12', '5/9', '6/8'].includes(pair);
  add('Bhakoot', 7, [SIGNS[b.sign], SIGNS[g.sign]], clash ? 0 : 7, 'Family life, wealth and children, from the distance between the Moon signs.',
    clash ? `Bhakoot dosha (${pair}). ${lb === lg ? 'Both signs have the same lord, which is held to cancel it.' : friends ? 'The lords of the signs are friends, which is held to ease it.' : 'No common exception applies.'}` : '');

  const [db, dg] = both((x) => Number(NADI[x.star % 6]));
  const sameNadi = db === dg;
  const nadiEased = b.star === g.star ? (b.pada !== g.pada ? 'Same nakshatra in different padas' : '') : b.sign === g.sign ? 'Same Moon sign with different nakshatras' : '';
  add('Nadi', 8, [NADIS[db], NADIS[dg]], sameNadi ? 0 : 8, 'Health and children. It carries the most weight.', sameNadi ? `Nadi dosha. ${nadiEased ? `${nadiEased}, which is held to cancel it.` : 'No common exception applies.'}` : '');

  const total = kootas.reduce((sum, k) => sum + k.points, 0);
  const mars = [manglik(bride), manglik(groom)];
  const concerns = [];
  if (sameNadi && !nadiEased) concerns.push('Nadi dosha');
  if (clash && lb !== lg && !friends) concerns.push('Bhakoot dosha');
  if (mars[0].is !== mars[1].is && !mars[0].eased && !mars[1].eased) concerns.push('only one of them is Manglik');
  const level = total < 18 ? 'Not recommended' : total < 24 ? 'Acceptable' : total <= 32 ? 'Good match' : 'Excellent match';
  return { kootas, total, manglik: mars, concerns, verdict: total >= 18 && concerns.length ? `${level}, with care` : level, stars: both((x) => `${NAKSHATRAS[x.star]} ${x.pada}, ${SIGNS[x.sign]}`) };
}

export const TARAS = ['Janma', 'Sampat', 'Vipat', 'Kshema', 'Pratyari', 'Sadhaka', 'Vadha', 'Mitra', 'Ati-mitra'];
const BAD_TARAS = [3, 5, 7];
