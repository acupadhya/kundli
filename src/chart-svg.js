import { SIGNS } from './jyotish.js';

export const SHORT = { Lagna: 'La', Sun: 'Su', Moon: 'Mo', Mars: 'Ma', Mercury: 'Me', Jupiter: 'Ju', Venus: 'Ve', Saturn: 'Sa', Rahu: 'Ra', Ketu: 'Ke', Uranus: 'Ur', Neptune: 'Ne', Pluto: 'Pl' };
const STATES = [['retrograde', '*'], ['combust', '^'], ['vargottama', '□'], ['exalted', '↑'], ['debilitated', '↓']];
// Per house, first to twelfth: middle of the planets, its shape, and where the sign number goes.
const NORTH = [
  [200, 92, 'diamond', 200, 180], [100, 36, 'flat', 100, 84], [36, 100, 'tall', 84, 100], [92, 200, 'diamond', 180, 200], [36, 300, 'tall', 84, 300], [100, 364, 'flat', 100, 316],
  [200, 308, 'diamond', 200, 220], [300, 364, 'flat', 300, 316], [364, 300, 'tall', 316, 300], [308, 200, 'diamond', 220, 200], [364, 100, 'tall', 316, 100], [300, 36, 'flat', 300, 84],
];
// Grid column and row of each sign, Aries to Pisces.
const SOUTH = [[1, 0], [2, 0], [3, 0], [3, 1], [3, 2], [3, 3], [2, 3], [1, 3], [0, 3], [0, 2], [0, 1], [0, 0]];

function rowsFor(n, shape) {
  if (shape === 'tall') return n <= 4 ? Array(n).fill(1) : [1, ...Array(Math.ceil((n - 2) / 2)).fill(2), 1];
  const per = shape === 'cell' && n <= 4 ? 2 : 3;
  return Array(Math.ceil(n / per)).fill(per);
}

function group(points, x, y, shape, full) {
  const rows = [];
  let at = 0;
  for (const size of rowsFor(points.length, shape)) rows.push(points.slice(at, at += size));
  const height = Math.min(full ? 33 : 25, (shape === 'tall' ? 150 : shape === 'flat' ? 66 : 100) / rows.length);
  const width = shape === 'tall' || shape === 'cell' ? 33 : 42;
  return rows.map((row, r) => row.map((p, c) => {
    const px = x + (c - (row.length - 1) / 2) * width;
    const py = y + (r - (rows.length - 1) / 2) * height + (full ? 4 : 0);
    const marks = full ? STATES.filter(([state]) => p[state]).map(([, mark]) => mark).join('') : '';
    return (full ? `<text class="deg" x="${px}" y="${py - 14}">${String(Math.floor(p.lon % 30)).padStart(2, '0')}</text>` : '')
      + `<text class="${p.name === 'Lagna' ? 'la' : ''}" x="${px}" y="${py}">${SHORT[p.name]}${marks && `<tspan class="marks">${marks}</tspan>`}</text>`;
  }).join('')).join('');
}

// first: sign of the first house. signOf(p): sign a planet is drawn in. full: also degrees and states.
const signButton = (sign, inside) => `<g class="pick" role="button" tabindex="0" data-act="view-from" data-id="${sign}" aria-label="View from ${SIGNS[sign]}">${inside}</g>`;
// The area to tap is larger than the number and lies away from the crossing lines, clear of its neighbours.
function northNumber(sign, shape, x, y) {
  const middle = (at) => (shape === 'diamond' ? 200 : at < 200 ? 100 : 300);
  return signButton(sign, `<circle class="hit" cx="${x + Math.sign(x - middle(x)) * 12}" cy="${y + Math.sign(y - middle(y)) * 12}" r="22"/><text class="no" x="${x}" y="${y}">${sign + 1}</text>`);
}

export function drawChart({ title, style, first, points, signOf, full = false }) {
  const placed = SIGNS.map(() => []);
  for (const p of points) placed[signOf(p)].push(p);
  const spoken = placed.map((list, s) => list.length && `${SIGNS[s]}: ${list.map((p) => [p.name, ...STATES.filter(([state]) => full && p[state]).map(([state]) => state)].join(' ')).join(', ')}`).filter(Boolean).join('; ');
  let body;
  if (style === 'south') {
    body = '<path d="M100 1V399M300 1V399M1 100H399M1 300H399M200 1V100M200 300V399M1 200H100M300 200H399"/>'
      + SOUTH.map(([c, r], s) => (s === first ? `<path d="M${c * 100 + 1} ${r * 100 + 22}L${c * 100 + 22} ${r * 100 + 1}"/>` : '') + group(placed[s], c * 100 + 50, r * 100 + 52, 'cell', full) + signButton(s, `<rect class="hit" x="${c * 100 + 2}" y="${r * 100 + 2}" width="96" height="96"/>`)).join('');
  } else {
    body = '<path d="M1 1L399 399M399 1L1 399M200 1L399 200L200 399L1 200Z"/>'
      + NORTH.map(([x, y, shape, sx, sy], h) => group(placed[(first + h) % 12], x, y, shape, full) + northNumber((first + h) % 12, shape, sx, sy)).join('');
  }
  return `<svg class="kundli" viewBox="0 0 400 400" role="group" aria-label="${title}. First house ${SIGNS[first]}. ${spoken}"><rect x="1" y="1" width="398" height="398"/>${body}</svg>`;
}
