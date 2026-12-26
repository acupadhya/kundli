/**
 * Keeps a copy of saved horoscopes, your own plans, saved dasha periods, palm readings, vastu checks and your descriptions in this Google Sheet.
 * Anyone holding both this script's web address and the key below can read and change them. Keep both private.
 *
 * @OnlyCurrentDoc
 */
const KEY = '__KEY__';
// Every tab has an ID first and a name second.
const TABS = {
  Horoscopes: ['ID', 'Name', 'Gender', 'Date of birth', 'Time of birth', 'City', 'Latitude', 'Longitude', 'Time zone', 'UTC offset', 'Updated', 'Status'],
  Periods: ['ID', 'Name', 'Dasha', 'Starts', 'Ends', 'Note', 'Kundli ID', 'Updated', 'Status'],
  Palms: ['ID', 'Name', 'Hand', 'Hand shape', 'Life line', 'Head line', 'Heart line', 'Fate line', 'Sun line', 'Mercury line', 'Marriage lines', 'Mounts', 'Marks', 'Note', 'Drawing', 'Traced lines', 'Kundli ID', 'Updated', 'Status'],
  Vastu: ['ID', 'Name', 'Kind', 'Shape', 'Main door', 'North-west', 'North', 'North-east', 'West', 'Centre', 'East', 'South-west', 'South', 'South-east', 'Score', 'Note', 'Updated', 'Status'],
  Descriptions: ['ID', 'Pane or chart', 'Description', 'Updated'],
};
// The user's own plans, for looking back. All of it is written in the app.
const PLANS = 'My plans';
const PLANNED = ['ID', 'Dasha', 'Starts', 'Ends', 'What I predicted', 'What happened', 'Status'];
const ID = 0, NAME = 1;

function doGet() {
  return ContentService.createTextOutput('Kundli backup is running. Paste this page\'s address into the app.');
}

function doPost(e) {
  try {
    const request = JSON.parse(e.postData.contents);
    if (request.key !== KEY) return reply({ error: 'The key does not match this sheet.' });
    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      const answer = { rows: sync('Horoscopes', request.rows), periods: sync('Periods', request.periods || []), palms: palms(request), vastu: sync('Vastu', request.vastu || []), descriptions: sync('Descriptions', request.descriptions || []) };
      myPlans(answer.periods, answer.descriptions);
      answer.plans = 2; // the version of that tab
      return reply(answer);
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    return reply({ error: String((err && err.message) || err) });
  }
}

// Drawings are long, so rows that the app already has are answered with their ID only.
function palms(request) {
  const known = request.knownPalms || {};
  return sync('Palms', request.palms || []).map((row) => (known[row[ID]] && known[row[ID]] === row[TABS.Palms.indexOf('Updated')] ? [row[ID]] : row));
}

// Copies the saved periods of the user's own kundli to their own tab. Rows are never removed.
// What happened is kept in Descriptions, with the ID outcome:<ID of the period>.
// Columns are found by their headings, so they can be moved and more can be added.
function myPlans(periods, descriptions) {
  const mark = descriptions.filter((row) => row[ID] === 'self')[0];
  const self = mark && mark[TABS.Descriptions.indexOf('Description')];
  const book = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = book.getSheetByName(PLANS);
  if (!sheet) {
    if (!self) return;
    sheet = book.insertSheet(PLANS);
    writeRows(sheet, 1, 0, [PLANNED]);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, sheet.getMaxRows(), PLANNED.length).setNumberFormat('@').setWrap(true).setVerticalAlignment('top');
    sheet.setColumnWidth(2, 200);
    sheet.setColumnWidths(5, 2, 320);
    sheet.hideColumns(1);
    // Sheets then warns before an edit. The owner cannot be shut out entirely, but the next backup puts the app's words back.
    sheet.protect().setDescription('Written by the app').setWarningOnly(true);
  }
  const cells = sheet.getRange(1, 1, Math.max(1, sheet.getLastRow()), Math.max(1, sheet.getLastColumn())).getDisplayValues();
  const place = PLANNED.map((heading) => cells[0].indexOf(heading));
  if (place[ID] < 0) throw new Error('The "' + PLANS + '" tab has no ID heading. Put ID back above the hidden first column.');
  place.forEach((column, k) => {
    if (column >= 0) return;
    place[k] = cells[0].length;
    cells.forEach((row, i) => row.push(i ? '' : PLANNED[k]));
    if (sheet.getMaxColumns() <= place[k]) sheet.insertColumnsAfter(sheet.getMaxColumns(), 1);
    writeRows(sheet, 1, place[k], [[PLANNED[k]]]);
  });
  const outcome = {};
  descriptions.forEach((row) => { if (row[ID].indexOf('outcome:') === 0) outcome[row[ID].slice(8)] = row[2]; });
  const at = {};
  cells.forEach((row, i) => { if (i && row[place[ID]]) at[row[place[ID]]] = i; });
  let end = cells.length;
  periods.slice().sort((a, b) => (a[3] < b[3] ? -1 : 1)).forEach((p) => {
    const [id, , dasha, starts, ends, note, kundli, , status] = p;
    const mine = kundli === self && status !== 'Deleted';
    if (!mine && at[id] === undefined) return;
    const i = at[id] === undefined ? end++ : at[id];
    // A plan that was removed keeps its last wording, for the record.
    const values = mine ? [id, dasha, starts, ends, note, outcome[id], ''] : [id, , , , , , status === 'Deleted' ? 'Removed from the app' : 'Not of Self'];
    values.forEach((value, k) => {
      if ((value !== undefined || (mine && k === 5)) && clean(value) !== (cells[i] ? cells[i][place[k]] : '')) writeRows(sheet, i + 1, place[k], [[clean(value)]]);
    });
  });
}

// Marks rows edited by hand as newer, so the app picks them up.
function onEdit(e) {
  const sheet = e.range.getSheet();
  const columns = TABS[sheet.getName()];
  if (!columns) return;
  const first = Math.max(2, e.range.getRow());
  const count = e.range.getRow() + e.range.getNumRows() - first;
  if (count > 0) writeRows(sheet, first, columns.indexOf('Updated'), Array.from({ length: count }, () => [new Date().toISOString()]));
}

// Stores each incoming row that is new or more recent, then returns every row.
function sync(tab, incoming) {
  const columns = TABS[tab];
  const UPDATED = columns.indexOf('Updated'), STATUS = columns.indexOf('Status');
  const sheet = openTab(tab, columns);
  const last = sheet.getLastRow();
  const rows = last > 1 ? sheet.getRange(2, 1, last - 1, columns.length).getDisplayValues() : [];
  const at = {};
  rows.forEach((row, i) => {
    // Rows typed straight into the sheet have no ID yet.
    if (row[NAME] && (!row[ID] || !row[UPDATED])) {
      row[ID] = row[ID] || Utilities.getUuid();
      row[UPDATED] = row[UPDATED] || new Date().toISOString();
      writeRows(sheet, i + 2, 0, [row]);
    }
    if (row[ID]) at[row[ID]] = i;
  });

  const added = [];
  incoming.forEach((values) => {
    const row = columns.map((_, i) => clean(values[i]));
    const i = at[row[ID]];
    if (i === undefined) {
      if (row[STATUS] !== 'Deleted') added.push(row);
    } else if (row[UPDATED] > rows[i][UPDATED]) {
      rows[i] = row;
      writeRows(sheet, i + 2, 0, [row]);
    }
  });
  if (added.length) writeRows(sheet, rows.length + 2, 0, added);
  SpreadsheetApp.flush();
  return rows.concat(added).filter((row) => row[ID]);
}

function openTab(tab, columns) {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = book.getSheetByName(tab);
  if (!sheet) {
    sheet = book.insertSheet(tab);
    writeRows(sheet, 1, 0, [columns]);
    sheet.setFrozenRows(1);
    // Plain text everywhere, so Sheets does not reformat dates that are typed in later.
    sheet.getRange(1, 1, sheet.getMaxRows(), columns.length).setNumberFormat('@');
  }
  const headings = sheet.getRange(1, 1, 1, columns.length).getDisplayValues()[0];
  if (headings.join() !== columns.join()) throw new Error('The column headings in the "' + tab + '" tab were changed. Put them back as: ' + columns.join(', '));
  return sheet;
}

function writeRows(sheet, row, column, values) {
  const missing = row + values.length - 1 - sheet.getMaxRows();
  if (missing > 0) sheet.insertRowsAfter(sheet.getMaxRows(), missing);
  sheet.getRange(row, column + 1, values.length, values[0].length).setNumberFormat('@').setValues(values);
}

// A leading = would be run as a formula.
function clean(value) {
  return String(value === undefined || value === null ? '' : value).replace(/^[=\s]+/, '');
}

function reply(body) {
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON);
}
