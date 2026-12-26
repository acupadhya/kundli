import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { standInSheet } from './stand-in-sheet.js';

const memory = new Map();
globalThis.localStorage = { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => memory.set(k, v) };
Object.defineProperty(globalThis, 'navigator', { value: { onLine: true }, configurable: true });
const { deleteChart, deletePeriod, describe, descriptions, deleteHome, getChart, saveChart, savedHomes, saveHome, savedPalms, savePalm, savedPeriods, savePeriod, savedCharts, allCharts, settings, syncNow, syncState, updateSettings } = await import('../src/store.js');

let sheet, during, online, sent, answered;
const sync = () => syncNow(() => {});
const rows = () => sheet.tabs.Horoscopes.cells.slice(1);
const pause = () => new Promise((r) => setTimeout(r, 3)); // so that two edits get different times
const birth = { name: 'Asha', gender: 'Female', date: '1990-05-05', time: '10:20:30', city: 'Pune', lat: 18.52, lon: 73.86, zone: 'Asia/Kolkata', offset: 5.5 };
const otherDevice = () => { const kept = memory.get('kundli.settings'); memory.clear(); memory.set('kundli.settings', kept); };

beforeEach(() => {
  memory.clear();
  sheet = standInSheet('secret');
  during = undefined;
  online = true;
  globalThis.fetch = async (_, { body }) => {
    sent = body;
    if (!online) throw new TypeError('Failed to fetch');
    const text = answered = sheet.post(body);
    during?.();
    during = undefined;
    return { text: async () => text };
  };
  updateSettings({ link: { url: 'x', key: 'secret' } });
});

test('a saved chart reaches the sheet and comes back on a new device', async () => {
  const { id } = saveChart(birth);
  await sync();
  assert.deepEqual(rows()[0].slice(1, 10), ['Asha', 'Female', '1990-05-05', '10:20:30', 'Pune', '18.52', '73.86', 'Asia/Kolkata', 'UTC+05:30']);
  assert.equal(getChart(id).dirty, false);
  otherDevice();
  await sync();
  const { id: _, updated, status, dirty, ...back } = getChart(id);
  assert.deepEqual(back, birth);
});

test('editing changes the same row, deleting keeps it marked', async () => {
  const { id } = saveChart(birth);
  await sync();
  await pause();
  saveChart({ ...getChart(id), name: 'Asha R' });
  await sync();
  assert.deepEqual(rows().map((r) => r[1]), ['Asha R']);
  await pause();
  deleteChart(id);
  assert.equal(savedCharts().length, 0);
  await sync();
  assert.deepEqual(rows().map((r) => [r[1], r[11]]), [['Asha R', 'Deleted']]);
  assert.equal(allCharts().length, 0);
});

test('offline charts wait and are sent later', async () => {
  online = false;
  saveChart(birth);
  await sync();
  assert.match(syncState.error, /No connection/);
  assert.equal(savedCharts()[0].dirty, true);
  online = true;
  await sync();
  assert.equal(syncState.error, '');
  assert.equal(rows().length, 1);
});

test('an edit made while a sync is out is not lost', async () => {
  const { id } = saveChart(birth);
  await pause();
  during = () => saveChart({ ...getChart(id), name: 'Newer' });
  await sync();
  assert.equal(getChart(id).name, 'Newer');
  assert.equal(rows()[0][1], 'Newer');
});

test('a row removed by hand is backed up again', async () => {
  saveChart(birth);
  await sync();
  sheet.tabs.Horoscopes.cells.splice(1, 1);
  await sync();
  assert.equal(rows().length, 1);
});

test('rows typed or edited in the sheet reach the app', async () => {
  const { id } = saveChart(birth);
  await sync();
  const tab = sheet.tabs.Horoscopes;
  await pause();
  tab.cells[1][1] = 'Edited';
  sheet.onEdit({ range: tab.getRange(2, 2) });
  tab.cells[2] = ['', 'Typed', '', '2001-02-03', '04:05', '', '10', '20', '', '+01:00', '', ''];
  await sync();
  assert.equal(getChart(id).name, 'Edited');
  assert.equal(savedCharts().find((r) => r.name === 'Typed').time, '04:05:00');
  assert.ok(tab.cells[2][0]);
});

test('a spoiled row is reported and the good copy kept', async () => {
  const { id } = saveChart(birth);
  await sync();
  sheet.tabs.Horoscopes.cells[1][3] = '5 May';
  await sync();
  assert.equal(getChart(id).date, '1990-05-05');
  assert.match(syncState.problems[0], /Asha.*date of birth/);
});

test('more charts than the sheet has rows, and formula-like names', async () => {
  for (let i = 0; i < 20; i++) saveChart({ ...birth, name: `=${i}+1` });
  await sync();
  assert.equal(rows().length, 20);
  assert.ok(rows().every((r) => /^\d+\+1$/.test(r[1])));
});

test('a wrong key changes nothing', async () => {
  updateSettings({ link: { url: 'x', key: 'guess' } });
  saveChart(birth);
  await sync();
  assert.match(syncState.error, /key does not match/);
  assert.equal(sheet.tabs.Horoscopes, undefined);
  assert.equal(savedCharts()[0].dirty, true);
});

test('descriptions are backed up, edited, cleared and restored', async () => {
  const text = 'Marriage, dharma\nand inner strength';
  describe('navamsha', 'Navamsha', text);
  describe('D-10', 'D-10 Dasamsa', 'Career');
  await sync();
  const cells = sheet.tabs.Descriptions.cells;
  assert.deepEqual(cells.slice(1).map((r) => r.slice(0, 3)), [['navamsha', 'Navamsha', text], ['D-10', 'D-10 Dasamsa', 'Career']]);
  assert.ok(Object.values(descriptions()).every((d) => !d.dirty));
  await pause();
  describe('D-10', 'D-10 Dasamsa', '');
  cells[1][2] = 'Changed in the sheet';
  sheet.onEdit({ range: sheet.tabs.Descriptions.getRange(2, 3) });
  await sync();
  assert.equal(cells[2][2], '');
  otherDevice();
  await sync();
  assert.deepEqual([descriptions().navamsha.text, descriptions()['D-10'].text], ['Changed in the sheet', '']);
  cells.splice(1, 1);
  await sync();
  assert.equal(cells.at(-1)[2], 'Changed in the sheet');
});

test('a description written while a sync is out is not lost', async () => {
  describe('dasha', 'Dasha', 'Old');
  await pause();
  during = () => describe('dasha', 'Dasha', 'New');
  await sync();
  assert.equal(descriptions().dasha.text, 'New');
  assert.equal(sheet.tabs.Descriptions.cells[1][2], 'New');
});

test('a sheet with the older script still backs up charts, and descriptions wait', async () => {
  const { fetch } = globalThis;
  globalThis.fetch = async (...args) => {
    const { descriptions: _, periods, palms, vastu, ...older } = JSON.parse(await (await fetch(...args)).text());
    return { text: async () => JSON.stringify(older) };
  };
  saveChart(birth);
  describe('dasha', 'Dasha', 'Periods');
  await sync();
  assert.deepEqual([syncState.oldScript, syncState.error, savedCharts()[0].dirty, descriptions().dasha.dirty], [true, '', false, true]);
});

test('saved periods are backed up, restored, edited, removed, and go with their kundli', async () => {
  const { id } = saveChart(birth);
  const period = { id: `${id}:Rahu › Mercury`, chart: id, name: 'Asha', dasha: 'Rahu › Mercury', start: '2030-01-02', end: '2032-07-21', note: 'Buy a house' };
  savePeriod(period);
  savePeriod({ ...period, id: `${id}:Jupiter`, dasha: 'Jupiter', start: '2029-01-01' });
  await sync();
  const { cells } = sheet.tabs.Periods;
  assert.deepEqual(cells[1].slice(1, 6), ['Asha', 'Rahu › Mercury', '2030-01-02', '2032-07-21', 'Buy a house']);
  otherDevice();
  await sync();
  assert.deepEqual(savedPeriods().map((p) => p.dasha), ['Jupiter', 'Rahu › Mercury']);
  const { updated, status, dirty, ...back } = savedPeriods()[1];
  assert.deepEqual(back, period);
  await pause();
  deletePeriod(savedPeriods()[0]);
  savePeriod({ ...back, note: 'Rent' });
  await sync();
  assert.deepEqual(cells.slice(1).map((r) => [r[5], r[8]]), [['Rent', ''], ['Buy a house', 'Deleted']]);
  cells[1][3] = 'soon';
  await sync();
  assert.match(syncState.problems[0], /Asha.*dates/);
  assert.equal(savedPeriods()[0].start, '2030-01-02');
  await pause();
  deleteChart(id);
  await sync();
  assert.equal(savedPeriods().length, 0);
  assert.equal(cells[1][8], 'Deleted');
});

test('palms are backed up, and their drawings are not sent again once both sides have them', async () => {
  const { id } = saveChart(birth);
  const drawing = `p1:${'A'.repeat(20000)}`;
  const palm = { id: `${id}:Left`, chart: id, name: 'Asha', hand: 'Left', shape: 'Air', life: 'Long', head: '', heart: '', fate: '', sun: '', mercury: '', marriage: '', mounts: '', marks: '', note: 'Clear', drawing, lines: '[[0,1,2,3,4]]' };
  savePalm(palm);
  await sync();
  assert.equal(savedPalms()[0].dirty, false);
  assert.ok(answered.length < 2000);
  await sync();
  assert.ok(sent.length < 2000 && answered.length < 2000);
  otherDevice();
  await sync();
  const { updated, status, dirty, ...back } = savedPalms()[0];
  assert.deepEqual(back, palm);
  await pause();
  sheet.tabs.Palms.cells[1][13] = 'Edited in the sheet';
  sheet.onEdit({ range: sheet.tabs.Palms.getRange(2, 14) });
  await sync();
  assert.equal(savedPalms()[0].note, 'Edited in the sheet');
  assert.equal(savedPalms()[0].drawing, drawing);
  await pause();
  during = () => savePalm({ ...savedPalms()[0], note: 'Newer' });
  await sync();
  assert.equal(savedPalms()[0].note, 'Newer');
  assert.equal(sheet.tabs.Palms.cells[1][13], 'Newer');
  await pause();
  deleteChart(id);
  await sync();
  assert.equal(savedPalms().length, 0);
  assert.equal(sheet.tabs.Palms.cells[1][18], 'Deleted');
});

test('vastu checks are backed up, restored and deleted', async () => {
  const home = { id: 'h1', name: 'Flat 302', kind: 'Flat', shape: 'Square', door: 'East 3', nw: 'Toilet', n: '', ne: 'Puja room, Living room', w: '', c: '', e: '', sw: '', s: '', se: 'Kitchen', score: '90', note: '' };
  saveHome(home);
  await sync();
  otherDevice();
  await sync();
  const { updated, status, dirty, ...back } = savedHomes()[0];
  assert.deepEqual(back, home);
  assert.equal(dirty, false);
  await pause();
  deleteHome(savedHomes()[0]);
  await sync();
  assert.equal(savedHomes().length, 0);
  assert.equal(sheet.tabs.Vastu.cells[1][17], 'Deleted');
});

test('AstroSage rules replace the old default once, and a later choice stays', () => {
  const before = localStorage.getItem('kundli.settings');
  const rules = () => [settings().rules, settings().ayanamsa];
  localStorage.setItem('kundli.settings', JSON.stringify({ rules: 'jhora', ayanamsa: 'chitra', theme: 'cream' }));
  assert.deepEqual([...rules(), settings().theme], ['astrosage', 'lahiri', 'cream']);
  updateSettings({ rules: 'jhora' });
  updateSettings({ ayanamsa: 'chitra' });
  assert.deepEqual(rules(), ['jhora', 'chitra']);
  localStorage.setItem('kundli.settings', JSON.stringify({ rules: 'jhora', ayanamsa: 'raman' }));
  assert.deepEqual(rules(), ['jhora', 'raman']);
  localStorage.setItem('kundli.settings', before ?? '{}');
});

test('plans of the own kundli get their own tab, with what happened beside them', async () => {
  const [me, other] = [saveChart(birth), saveChart({ ...birth, name: 'Other' })];
  const plan = (id, chart, start, note) => savePeriod({ id, chart, name: 'x', dasha: `Dasha ${id}`, start, end: '2031-01-01', note });
  const seen = (...columns) => sheet.tabs['My plans'].cells.slice(1).map((r) => columns.map((i) => r[i] ?? ''));
  plan('b', me.id, '2030-01-01', 'Buy a house');
  plan('a', me.id, '2028-01-01', '=Study');
  plan('c', other.id, '2027-01-01', 'Not mine');
  await sync();
  assert.equal(sheet.tabs['My plans'], undefined); // nobody is Self yet
  assert.equal(syncState.noPlans, false);

  describe('self', 'Self', me.id);
  await sync();
  assert.deepEqual(seen(0, 1, 4), [['a', 'Dasha a', 'Study'], ['b', 'Dasha b', 'Buy a house']]);

  // Sorted, a column added, a heading lost, and something typed over.
  const { cells } = sheet.tabs['My plans'];
  [cells[1], cells[2]] = [cells[2], cells[1]];
  cells[0][7] = 'Marks';
  cells[1][7] = '8';
  cells[1][5] = 'typed in the sheet';
  await pause();
  describe('outcome:a', 'What happened', 'Passed');
  await sync();
  assert.deepEqual(seen(0, 5, 7), [['b', '', '8'], ['a', 'Passed', '']]);
  await pause();
  plan('b', me.id, '2030-01-01', 'Buy a flat');
  deletePeriod(savedPeriods().find((p) => p.id === 'a'));
  plan('d', me.id, '2029-01-01', 'Travel');
  cells[0][5] = 'Mine now';
  describe('outcome:b', 'What happened', 'Bought in May');
  await sync();
  assert.equal(cells[0][8], 'What happened');
  assert.deepEqual(seen(0, 4, 6, 7, 8), [['b', 'Buy a flat', '', '8', 'Bought in May'], ['a', 'Study', 'Removed from the app', '', ''], ['d', 'Travel', '', '', '']]);

  // Another kundli becomes Self.
  await pause();
  describe('self', 'Self', other.id);
  await sync();
  assert.deepEqual(seen(0, 6), [['b', 'Not of Self'], ['a', 'Removed from the app'], ['d', 'Not of Self'], ['c', '']]);
  assert.equal(cells[1][8], 'Bought in May');
  const before = JSON.stringify(cells);
  await sync();
  assert.equal(JSON.stringify(cells), before);
  assert.equal(syncState.error, '');
  otherDevice();
  await sync();
  assert.equal(descriptions()['outcome:b'].text, 'Bought in May');
});
