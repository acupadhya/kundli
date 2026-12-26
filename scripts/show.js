// Prints a chart for comparison with JHora: node scripts/show.js date time offset lat lon [ayanamsa]
import { castChart, loadEngine } from '../src/engine.js';
import { SIGNS, varga, VARGAS } from '../src/jyotish.js';

const [date, time, offset, lat, lon, ayanamsa] = process.argv.slice(2);
const chart = castChart(await loadEngine(), { date, time, offset: +offset, lat: +lat, lon: +lon }, { ayanamsa });
const local = (ms) => new Date(ms + offset * 36e5).toISOString().slice(0, 19);
const dms = (lon) => {
  const s = (lon % 30) * 3600;
  return `${Math.floor(s / 3600)} ${SIGNS[Math.floor(lon / 30)].slice(0, 3)} ${Math.floor(s / 60) % 60}' ${(s % 60).toFixed(2)}"`;
};
for (const p of chart.points) console.log(p.name.padEnd(8), dms(p.lon).padEnd(20), p.retrograde ? 'R' : ' ', p.nakshatra.name, p.nakshatra.pada, p.karaka);
console.log('ayanamsa', chart.ayanamsa.toFixed(6), JSON.stringify({ ...chart.panchanga, sunrise: local(chart.panchanga.sunrise), sunset: local(chart.panchanga.sunset) }));
for (const d of chart.dashas) console.log(d.lord, local(chart.dashaMs(d.start)));
for (const [n] of VARGAS) console.log(`D-${n}`, chart.points.map((p) => `${p.name.slice(0, 2)}:${SIGNS[varga(p.lon, n)].slice(0, 2)}`).join(' '));
