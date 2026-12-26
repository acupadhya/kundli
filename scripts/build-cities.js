// Writes public/cities.tsv from GeoNames data (CC BY 4.0). The first line maps state codes to names;
// the others are places, largest first where the population is known.
import { writeFileSync } from 'node:fs';
import populated from 'all-the-cities';
import cities from 'cities.json' with { type: 'json' };
import states from 'cities.json/admin1.json' with { type: 'json' };

// The city list has no populations, so they are matched from the other source by name and rounded position.
const spot = (name, country, lat, lon) => `${name}|${country}|${Math.round(lat * 5)}|${Math.round(lon * 5)}`;
const people = new Map(populated.map((c) => [spot(c.name, c.country, c.loc.coordinates[1], c.loc.coordinates[0]), c.population]));
const rows = cities
  .map((c) => [people.get(spot(c.name, c.country, c.lat, c.lng)) ?? 0, c])
  .sort((a, b) => b[0] - a[0])
  .map(([, c]) => [c.name.replace(/\s+/g, ' '), c.admin1, c.country, (+c.lat).toFixed(3), (+c.lng).toFixed(3)].join('\t'));
writeFileSync(new URL('../public/cities.tsv', import.meta.url), [JSON.stringify(Object.fromEntries(states.map((s) => [s.code, s.name]))), ...rows].join('\n'));
console.log(`${rows.length} places`);
