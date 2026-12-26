/**
 * Keeps a copy of saved horoscopes, saved dasha periods, palm readings, vastu checks and your descriptions in this Google Sheet.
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
      return reply({ rows: sync('Horoscopes', request.rows), periods: sync('Periods', request.periods || []), palms: palms(request), vastu: sync('Vastu', request.vastu || []), descriptions: sync('Descriptions', request.descriptions || []) });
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
