import { exchange, fromHomeRow, fromPalmRow, fromPeriodRow, merge, mergeDescriptions } from './sync.js';

const CHARTS = 'kundli.charts';
const PERIODS = 'kundli.periods';
const PALMS = 'kundli.palms';
const HOMES = 'kundli.homes';
const DESCRIPTIONS = 'kundli.descriptions';
const SETTINGS = 'kundli.settings';
const read = (key, fallback) => JSON.parse(localStorage.getItem(key)) ?? fallback;
const write = (key, value) => localStorage.setItem(key, JSON.stringify(value));

export function settings() {
  const saved = read(SETTINGS, {});
  // The default was once Jagannatha Hora, and any change stored it. Without the mark it was not a choice made since.
  if (!saved.newRules && saved.rules === 'jhora' && saved.ayanamsa === 'chitra') { delete saved.rules; delete saved.ayanamsa; }
  if (saved.theme === 'black') delete saved.theme; // the default before Sky and gold, stored the same way
  return { theme: 'sky', style: 'north', rules: 'astrosage', ayanamsa: 'lahiri', dasha: 'vimshottari', newRules: true, saveNew: true, link: null, scriptKey: '', place: null, ...saved };
}
export const updateSettings = (change) => write(SETTINGS, { ...settings(), ...change });

function put(key, record) {
  const saved = { status: '', ...record, id: record.id || crypto.randomUUID(), updated: new Date().toISOString(), dirty: true };
  write(key, [...read(key, []).filter((r) => r.id !== saved.id), saved]);
  return saved;
}
const kept = (key) => read(key, []).filter((r) => r.status !== 'Deleted');

export const allCharts = () => read(CHARTS, []);
export const savedCharts = () => kept(CHARTS).sort((a, b) => (a.updated < b.updated ? 1 : -1));
export const getChart = (id) => savedCharts().find((r) => r.id === id);

export const saveChart = (record) => put(CHARTS, record);
// Its saved periods and palms go with it.
export function deleteChart(id) {
  saveChart({ ...getChart(id), status: 'Deleted' });
  savedPeriods().filter((p) => p.chart === id).forEach(deletePeriod);
  savedPalms().filter((p) => p.chart === id).forEach(deletePalm);
}

// Dasha periods kept for later, earliest first: { id, chart, name, dasha: 'Rahu › Mercury', start, end, note }.
export const allPeriods = () => read(PERIODS, []);
export const savedPeriods = () => kept(PERIODS).sort((a, b) => (a.start < b.start ? -1 : 1));
export const savePeriod = (period) => put(PERIODS, period);
export const deletePeriod = (period) => savePeriod({ ...period, status: 'Deleted' });

// One record for each hand. chart is the kundli's ID, or the person's own ID when they have no kundli. shortcut: the browser keeps about 5 MB here, roughly 200 people
// with both hands drawn; move to IndexedDB if that is ever too little.
export const allPalms = () => read(PALMS, []);
export const savedPalms = () => kept(PALMS);
export const savePalm = (palm) => put(PALMS, palm);
export const deletePalm = (palm) => savePalm({ ...palm, status: 'Deleted' });

// Vastu checks.
export const allHomes = () => read(HOMES, []);
export const savedHomes = () => kept(HOMES).sort((a, b) => (a.updated < b.updated ? 1 : -1));
export const saveHome = (home) => put(HOMES, home);
export const deleteHome = (home) => saveHome({ ...home, status: 'Deleted' });

// What the user wrote about each pane and chart.
export const descriptions = () => read(DESCRIPTIONS, {});
export const describe = (id, name, text) => write(DESCRIPTIONS, { ...descriptions(), [id]: { name, text, updated: new Date().toISOString(), dirty: true } });

// noPlans: the script is from before the present My plans tab. oldScript: the sheet still runs a script from before periods, palms, vastu or descriptions existed.
export const syncState = { running: false, error: '', problems: [], last: '', oldScript: false, noPlans: false };
let again = false;

// Safe to call at any time: calls made while one is running lead to one more run.
export async function syncNow(onChange) {
  const { link } = settings();
  if (!link) return;
  if (syncState.running) {
    again = true;
    return;
  }
  syncState.running = true;
  onChange();
  try {
    let passes = 0;
    do {
      again = false;
      const answer = await exchange(link, allCharts(), allPeriods(), allPalms(), allHomes(), descriptions());
      if (settings().link?.url !== link.url) break; // unlinked meanwhile
      // Read again: a chart may have been edited while the request was out.
      const { merged, problems } = merge(allCharts(), answer.rows);
      write(CHARTS, merged);
      if (answer.periods) {
        const periods = merge(allPeriods(), answer.periods, fromPeriodRow, 7);
        write(PERIODS, periods.merged);
        problems.push(...periods.problems);
      }
      if (answer.palms) {
        const palms = merge(allPalms(), answer.palms, fromPalmRow, 17);
        write(PALMS, palms.merged);
        problems.push(...palms.problems);
      }
      if (answer.vastu) {
        const homes = merge(allHomes(), answer.vastu, fromHomeRow, 16);
        write(HOMES, homes.merged);
        problems.push(...homes.problems);
      }
      if (answer.descriptions) write(DESCRIPTIONS, mergeDescriptions(descriptions(), answer.descriptions));
      Object.assign(syncState, { error: '', problems, last: new Date().toISOString(), oldScript: !answer.vastu || !answer.palms || !answer.periods || !answer.descriptions, noPlans: answer.plans !== 2 });
    } while ((again || allCharts().some((r) => r.dirty) || (!syncState.oldScript && [...allPeriods(), ...allPalms(), ...allHomes(), ...Object.values(descriptions())].some((d) => d.dirty))) && ++passes < 3);
  } catch (err) {
    syncState.error = err instanceof TypeError || !navigator.onLine ? 'No connection to Google. Charts are safe on this device and will be sent later.' : err.name === 'TimeoutError' ? 'Google took too long to answer. It will be tried again.' : err.message;
  } finally {
    syncState.running = false;
    onChange();
  }
}
