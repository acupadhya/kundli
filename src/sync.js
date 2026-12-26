import { formatOffset, parseOffset } from './time.js';
import { readDoor, readDoors } from './vastu.js';

// Column order of the sheet; apps-script/Code.gs holds the same list.
export const toRow = (r) => [r.id, r.name, r.gender, r.date, r.time, r.city, r.lat, r.lon, r.zone, `UTC${formatOffset(r.offset)}`, r.updated, r.status ?? ''].map(String);

export function fromRow(row) {
  const [id, name, gender, date, time, city, lat, lon, zone, offset, updated, status] = row.map((x) => String(x).trim());
  const r = { id, name, gender, date, time: time.length === 5 ? `${time}:00` : time, city, lat: lat === '' ? NaN : Number(lat), lon: lon === '' ? NaN : Number(lon), zone, offset: parseOffset(offset.replace(/^UTC/i, '')), updated, status };
  const problem = validate(r);
  if (problem) throw new Error(problem);
  return r;
}

export const toPeriodRow = (p) => [p.id, p.name, p.dasha, p.start, p.end, p.note, p.chart, p.updated, p.status ?? ''].map(String);

export function fromPeriodRow(row) {
  const [id, name, dasha, start, end, note, chart, updated, status] = row.map((x) => String(x).trim());
  for (const day of [start, end]) if (!/^\d{4}-\d\d-\d\d$/.test(day) || Number.isNaN(Date.parse(day))) throw new Error('Enter its dates as YYYY-MM-DD.');
  return { id, name, dasha, start, end, note, chart, updated, status };
}

// Order of the Palms tab. lines: what was traced over the drawing.
const PALM = ['id', 'name', 'hand', 'shape', 'life', 'head', 'heart', 'fate', 'sun', 'mercury', 'marriage', 'mounts', 'marks', 'note', 'drawing', 'lines', 'chart', 'updated', 'status'];
export const toPalmRow = (p) => PALM.map((field) => String(p[field] ?? ''));
export function fromPalmRow(row) {
  const palm = Object.fromEntries(PALM.map((field, i) => [field, String(row[i]).trim()]));
  if (!['Left', 'Right'].includes(palm.hand)) throw new Error('Enter its hand as Left or Right.');
  return palm;
}

// Order of the Vastu tab. Each zone lists its rooms, with commas between.
const HOME = ['id', 'name', 'kind', 'shape', 'door', 'nw', 'n', 'ne', 'w', 'c', 'e', 'sw', 's', 'se', 'score', 'note', 'updated', 'status'];
export const toHomeRow = (h) => HOME.map((field) => String(h[field] ?? ''));
export function fromHomeRow(row) {
  const home = Object.fromEntries(HOME.map((field, i) => [field, String(row[i]).trim()]));
  const { main, others } = readDoors(home);
  const given = home.door.split(';').map((d) => d.trim());
  if (home.door && ((!main && given[0] !== 'Not set') || others.length < given.length - 1 || !given.every((d) => d === 'Not set' || readDoor(d)))) throw new Error('Enter its doors like East 3, or East 3; North 4 with the main door first.');
  return home;
}

// Returns what is wrong with a record, or ''.
export function validate(r) {
  if (!r.name) return 'Enter a name.';
  const day = new Date(`${r.date}T00:00:00Z`);
  if (!/^\d{4}-\d\d-\d\d$/.test(r.date) || Number.isNaN(+day) || day.toISOString().slice(0, 10) !== r.date) return 'Enter the date of birth as YYYY-MM-DD.';
  if (r.date < '1600' || r.date >= '2400') return 'The date of birth must be between the years 1600 and 2399.';
  if (!/^([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(r.time)) return 'Enter the time of birth as HH:MM, 24-hour.';
  if (!(Math.abs(r.lat) < 90)) return 'Enter a latitude between 90 S and 90 N.';
  if (!(Math.abs(r.lon) <= 180)) return 'Enter a longitude between 180 W and 180 E.';
  if (!Number.isFinite(r.offset)) return 'Enter the UTC offset like +05:30.';
  return '';
}

// Combines this device's charts, or saved periods, with every row of their tab. The most recent edit wins.
// updatedAt is the column of the edit time; the status is in the next one.
export function merge(local, rows, parse = fromRow, updatedAt = 10) {
  const charts = new Map(local.map((r) => [r.id, r]));
  const seen = new Set();
  const problems = [];
  for (const row of rows) {
    const [id, name] = row;
    const deleted = row[updatedAt + 1] === 'Deleted';
    seen.add(id);
    const mine = charts.get(id);
    if (mine?.dirty && mine.updated > row[updatedAt]) continue;
    if (deleted) {
      charts.delete(id);
      continue;
    }
    try {
      charts.set(id, { ...parse(row), dirty: false });
    } catch (err) {
      problems.push(`"${name || id}" in the sheet was skipped. ${err.message}`);
    }
  }
  for (const r of local) {
    if (seen.has(r.id)) continue;
    if (r.status === 'Deleted') charts.delete(r.id);
    else charts.set(r.id, { ...r, dirty: true }); // missing from the sheet, so back it up again
  }
  return { merged: [...charts.values()], problems };
}

// The same for descriptions, kept as { id: { name, text, updated, dirty } }.
export function mergeDescriptions(local, rows) {
  const all = Object.fromEntries(Object.entries(local).map(([id, d]) => [id, { ...d, dirty: true }])); // unless found below
  for (const [id, name, text, updated] of rows) {
    if (!(local[id]?.dirty && local[id].updated > updated)) all[id] = { name, text, updated, dirty: false };
  }
  return all;
}

export async function exchange({ url, key }, charts, periods, palms, homes, descriptions) {
  const response = await fetch(url, {
    method: 'POST',
    // A plain string body avoids a CORS preflight, which Apps Script cannot answer.
    body: JSON.stringify({ key, rows: charts.filter((r) => r.dirty).map(toRow), periods: periods.filter((p) => p.dirty).map(toPeriodRow), palms: palms.filter((p) => p.dirty).map(toPalmRow), knownPalms: Object.fromEntries(palms.map((p) => [p.id, p.updated])), vastu: homes.filter((h) => h.dirty).map(toHomeRow), descriptions: Object.entries(descriptions).filter(([, d]) => d.dirty).map(([id, d]) => [id, d.name, d.text, d.updated]) }),
    credentials: 'omit',
    signal: AbortSignal.timeout(45000),
  });
  let answer;
  try {
    answer = JSON.parse(await response.text());
  } catch {
    throw new Error('Google did not run the script. Check that it is deployed as a web app with access set to "Anyone".');
  }
  if (answer.error) throw new Error(answer.error);
  if (answer.palms) answer.palms = answer.palms.map((row) => (row.length === 1 ? toPalmRow(palms.find((p) => p.id === row[0])) : row));
  return answer;
}
