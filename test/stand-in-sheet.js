// Runs the real Code.gs against an in-memory sheet.
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import vm from 'node:vm';

export function standInSheet(key) {
  const tabs = {};
  const makeTab = (name) => {
    const cells = [];
    let max = 5; // small, to exercise adding rows
    const tab = {
      cells, getName: () => name, getMaxRows: () => max, setFrozenRows() {}, setColumnWidth() {}, setColumnWidths() {}, hideColumns() {}, getMaxColumns: () => 26,
      protect: () => ({ setDescription() { return this; }, setWarningOnly() { return this; } }),
      getLastColumn: () => Math.max(0, ...cells.map((row) => row?.length ?? 0)),
      getLastRow: () => cells.reduce((last, row, i) => (row?.some((c) => c !== '' && c !== undefined) ? i + 1 : last), 0),
      insertRowsAfter: (_, n) => { max += n; },
      getRange(row, column, height = 1, width = 1) {
        if (row + height - 1 > max) throw new Error('The coordinates of the range are outside the dimensions of the sheet.');
        const range = {
          getSheet: () => tab, getRow: () => row, getNumRows: () => height, setNumberFormat: () => range, setWrap: () => range, setVerticalAlignment: () => range,
          getDisplayValues: () => Array.from({ length: height }, (_, r) => Array.from({ length: width }, (_, c) => cells[row - 1 + r]?.[column - 1 + c] ?? '')),
          setValues(values) {
            values.forEach((line, r) => line.forEach((v, c) => {
              if (String(v).startsWith('=')) throw new Error('formula written');
              (cells[row - 1 + r] ??= [])[column - 1 + c] = String(v);
            }));
            return range;
          },
        };
        return range;
      },
    };
    return (tabs[name] = tab);
  };
  const output = (text) => ({ text, setMimeType() { return this; } });
  const context = vm.createContext({
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: (n) => tabs[n] ?? null, insertSheet: makeTab }), flush() {} },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    ContentService: { createTextOutput: output, MimeType: { JSON: 'json' } },
    Utilities: { getUuid: randomUUID },
  });
  vm.runInContext(readFileSync(new URL('../apps-script/Code.gs', import.meta.url), 'utf8').replace('__KEY__', key), context);
  return { tabs, post: (body) => context.doPost({ postData: { contents: body } }).text, onEdit: (e) => context.onEdit(e) };
}
