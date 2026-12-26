// Judges where the rooms of a home lie, by commonly taught vastu rules. Schools differ on details.
export const ZONES = {
  nw: ['North-west', 'air, movement'], n: ['North', 'Kubera, wealth'], ne: ['North-east', 'water, prayer; to be light and clean'],
  w: ['West', 'Varuna, gains'], c: ['Centre', 'Brahmasthan; to be open and light'], e: ['East', 'the Sun, health'],
  sw: ['South-west', 'earth, stability; to be heavy'], s: ['South', 'Yama, rest'], se: ['South-east', 'fire, energy'],
};
export const KINDS = ['Flat', 'House', 'Plot', 'Shop or office'];
export const SHAPES = { Square: 1, Rectangle: 0.85, 'Long and narrow (over twice as long as wide)': 0.4, 'L-shaped or irregular': 0.1 };

// name: [weight, best zones, good zones, zones to avoid, what helps when it is badly placed]. Zones not listed are neutral.
export const ROOMS = {
  Kitchen: [3, 'se', 'nw e', 'ne sw n c', 'Put the stove in the south-east corner of the kitchen, cook facing east and keep the sink away from the stove.'],
  'Main bedroom': [3, 'sw', 's w', 'ne se c', 'Use a room in the south-west if you can. Otherwise put the bed in its south-west part, head to the south.'],
  "Children's bedroom": [1, 'w', 'nw e n', 'sw se c', 'Place the bed with the head to the east or south and the desk facing east or north.'],
  'Guest bedroom': [1, 'nw', 'w', 'sw ne c', 'Give guests a room in the north-west and keep the south-west for the head of the family.'],
  'Living room': [1, 'n e ne', 'nw c', 'sw', 'Put heavy furniture along its south and west walls and leave the north-east part open.'],
  'Dining area': [1, 'w', 'e n s', 'sw', 'Seat people facing east or north, and keep the table out of the south-west corner.'],
  'Puja room': [2, 'ne', 'e n', 's sw se', 'Move the altar to the north-east part of the home or of a room, and pray facing east.'],
  Toilet: [3, 'nw', 'w', 'ne c sw e n se', 'Keep the door shut and the room dry, clean and well aired. Fix leaks quickly. Do not share a wall with the altar.'],
  'Bathroom (no toilet)': [1, 'e', 'n nw w', 'sw c se', 'Let water drain towards the north or east, and keep it dry and aired.'],
  Staircase: [1, 'sw s w', 'nw se', 'ne c n e', 'Keep the space under the stairs clear and lit. Stairs should turn clockwise going up.'],
  'Study or work desk': [1, 'ne e', 'n w', 'c', 'Sit facing east or north with a solid wall behind you.'],
  'Store room': [1, 'sw', 's w nw', 'ne c', 'Move heavy things to the south-west and keep this part light and tidy.'],
  'Balcony or open space': [1, 'n e ne', 'nw', 'sw s', 'Put heavy plant pots here, and open the north and east windows more often.'],
  'Overhead water tank': [1, 'sw', 'w s', 'ne c se', 'Move the tank to the west or south-west, and stop any overflow.'],
  'Underground water or borewell': [2, 'ne', 'n e', 'sw se s c nw', 'Use a water source in the north-east when a new one is made, and keep this one covered.'],
  'Electrical board or inverter': [1, 'se', 'nw', 'ne sw c', 'Keep electrical equipment in the south-east part of the home or room.'],
  'Safe or valuables': [1, 'n', 'sw', 'se ne', 'Keep it in the south-west part of a room, opening towards the north.'],
  Parking: [1, 'nw', 'se', 'ne sw c', 'Park in the north-west, and leave the north-east clear.'],
  'Missing (cut) area': [3, '', '', 'nw n ne w c e sw s se', 'Treat the missing part with good light and mirrors on the inner wall. A cut in the north-east or south-west counts most.'],
  'Extended area': [2, 'ne', 'n e', 'nw w c sw s se', 'Use the extension only for light purposes, or divide it from the main home.'],
  'Empty and open': [1, 'c', 'ne n e', 'sw', 'Give this corner weight: a cupboard or heavy furniture.'],
};

// The 32 places of a main door, eight on each wall, counted clockwise: from the left as you face the wall from inside.
const DOORS = {
  e: ['Shikhi', 'Parjanya', 'Jayanta', 'Indra', 'Surya', 'Satya', 'Bhrisha', 'Akasha'],
  s: ['Anila', 'Pusha', 'Vitatha', 'Grihakshata', 'Yama', 'Gandharva', 'Bhringaraja', 'Mriga'],
  w: ['Pitra', 'Dauvarika', 'Sugriva', 'Pushpadanta', 'Varuna', 'Asura', 'Shosha', 'Papayakshma'],
  n: ['Roga', 'Naga', 'Mukhya', 'Bhallata', 'Soma', 'Bhujaga', 'Aditi', 'Diti'],
};
const GOOD_DOORS = { e: [3, 4], s: [3, 4], w: [3, 4, 5], n: [3, 4, 5] };
const FAIR_DOORS = { e: [2, 5, 6], s: [], w: [6], n: [7, 8] };
const WALLS = { e: 0.8, n: 0.8, w: 0.55, s: 0.35 }; // when only the wall is known

// Reads "East 3" or "East".
export function readDoor(text) {
  const [, name, part] = /^(North|East|South|West)(?: ([1-8]))?$/.exec(text ?? '') ?? [];
  return name ? { wall: name[0].toLowerCase(), name, part: Number(part ?? 0) } : null;
}
export const roomsIn = (home, zone) => (home[zone] ?? '').split(',').map((r) => r.trim()).filter((r) => ROOMS[r]);

const names = (zones) => zones.split(' ').filter(Boolean).map((z) => ZONES[z][0].toLowerCase()).join(', ');

// Returns { score: 0-100 or null, findings: [{ what, where, mark: 0-1, why, help }] }, the worst first.
export function judge(home) {
  const findings = [];
  const door = readDoor(home.door);
  if (door) {
    const { wall, name, part } = door;
    const mark = !part ? WALLS[wall] : GOOD_DOORS[wall].includes(part) ? 1 : FAIR_DOORS[wall].includes(part) ? 0.5 : 0.1;
    findings.push({
      what: 'Main door', where: part ? `${name}, part ${part} (${DOORS[wall][part - 1]})` : name, weight: 3, mark,
      why: part ? `On the ${name.toLowerCase()} wall, parts ${GOOD_DOORS[wall].join(', ')} are the good ones.` : 'Judged by its wall only. Its part of the wall decides more.',
      help: mark < 0.5 ? 'Keep the entrance bright, clean and unblocked, with a threshold and a name plate. If there is a second door in a better part, use that one more.' : '',
    });
  }
  if (SHAPES[home.shape]) {
    findings.push({ what: 'Shape', where: home.shape, weight: 1, mark: SHAPES[home.shape], why: 'A square or a moderate rectangle is best.', help: SHAPES[home.shape] < 0.5 ? 'Divide the space inside with cupboards or screens into squarer parts.' : '' });
  }
  const placed = {};
  for (const zone of Object.keys(ZONES)) for (const room of roomsIn(home, zone)) (placed[room] ??= []).push(zone);
  for (const [room, zones] of Object.entries(placed)) {
    const [weight, best, good, avoid, help] = ROOMS[room];
    for (const zone of zones) {
      const has = (list) => list.split(' ').includes(zone);
      const mark = has(best) ? 1 : has(good) ? 0.8 : has(avoid) ? 0 : 0.5;
      const better = best ? `Best: ${names(best)}.${good ? ` Also good: ${names(good)}.` : ''}` : 'A home without cuts is best.';
      findings.push({ what: room, where: ZONES[zone][0], weight: weight / zones.length, serious: weight === 3 && mark === 0, mark, why: `${ZONES[zone][0]}: ${ZONES[zone][1]}. ${better}`, help: mark < 0.5 ? help : '' });
    }
  }
  const total = findings.reduce((sum, f) => sum + f.weight, 0);
  findings.sort((a, b) => a.mark - b.mark || b.weight - a.weight);
  const score = Math.round((findings.reduce((sum, f) => sum + f.weight * f.mark, 0) / total) * 100);
  // However good the rest is, a home with a serious fault is never better than mixed.
  return { score: !total ? null : findings.some((f) => f.serious) ? Math.min(score, 64) : score, findings };
}
export const verdict = (score) => (score >= 80 ? 'Very good' : score >= 65 ? 'Good' : score >= 45 ? 'Mixed' : 'Weak');
