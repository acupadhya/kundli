const formatters = new Map();
function wallClock(zone, ms) {
  if (!formatters.has(zone)) {
    formatters.set(zone, new Intl.DateTimeFormat('en-US', { timeZone: zone, calendar: 'gregory', numberingSystem: 'latn', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }));
  }
  const p = Object.fromEntries(formatters.get(zone).formatToParts(ms).map((x) => [x.type, +x.value]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
}

export const localMs = (date, time) => Date.parse(`${date}T${time.length === 5 ? `${time}:00` : time}Z`);

// Hours east of UTC for a local clock time, using the zone's history.
// When a clock change repeats an hour, this gives the first of the two; the user can override it.
export function zoneOffset(zone, date, time) {
  const local = localMs(date, time);
  const offsets = [local - 864e5, local + 864e5].map((t) => wallClock(zone, t) - t);
  const fits = offsets.find((o) => wallClock(zone, local - o) === local);
  return (fits ?? offsets[0]) / 36e5;
}

// The same for a moment in time.
export const offsetAt = (zone, ms) => (wallClock(zone, ms) - Math.floor(ms / 1000) * 1000) / 36e5;

export function formatOffset(hours) {
  const s = Math.round(Math.abs(hours) * 3600);
  const two = (n) => String(n).padStart(2, '0');
  const sec = s % 60;
  return `${hours < 0 ? '-' : '+'}${two(Math.floor(s / 3600))}:${two(Math.floor(s / 60) % 60)}${sec ? `:${two(sec)}` : ''}`;
}

// Returns NaN when the text is not an offset between -15:59 and +15:59.
export function parseOffset(text) {
  const m = /^([+-])?(\d{1,2}):([0-5]\d)(?::([0-5]\d))?$/.exec(String(text).trim());
  if (!m || +m[2] > 15) return NaN;
  return (m[1] === '-' ? -1 : 1) * (+m[2] + m[3] / 60 + (m[4] ?? 0) / 3600);
}

// Reads 28.61, -33.5, 28 37 N, 77E13 or 71°41'10" W. Returns NaN for anything else.
export function parseCoordinate(text) {
  const t = String(text).trim().toUpperCase();
  if (/^[+-]?\d+(\.\d+)?$/.test(t)) return Number(t);
  if ((t.match(/[NSEW]/g) ?? []).length !== 1 || /[^\d\s.NSEW°'"′″]/.test(t)) return NaN;
  const [d, m = 0, s = 0, ...rest] = t.match(/\d+(\.\d+)?/g)?.map(Number) ?? [];
  if (d === undefined || m >= 60 || s >= 60 || rest.length) return NaN;
  return (/[SW]/.test(t) ? -1 : 1) * (d + m / 60 + s / 3600);
}

// Moves a moment by whole units of the device's own clock. A day the new month lacks becomes its last day.
export function stepTime(moment, unit, n) {
  const d = new Date(moment);
  if (unit === 'minute') return new Date(+d + n * 6e4);
  if (unit === 'hour') return new Date(+d + n * 36e5);
  if (unit === 'day') { d.setDate(d.getDate() + n); return d; }
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + n * (unit === 'year' ? 12 : 1));
  d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  return d;
}
