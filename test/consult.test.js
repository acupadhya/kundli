import test from 'node:test';
import assert from 'node:assert/strict';
import { dialable, messageOf, readConsultation, writeConsultation } from '../src/consult.js';

const parts = [{ dasha: 'Rahu › Ketu', start: '2028-10-01', end: '2029-09-28' }, { dasha: 'Rahu › Mercury', start: '2026-05-02', end: '2028-10-01' }];
const given = { chart: 'c1', name: 'Asha', given: '2026-12-27', heading: ' Change  of work ', text: 'Wait until May.\n\nThen apply.\n', parts };

test('a consultation for several periods is kept in one record, in order of time', () => {
  const p = writeConsultation(given);
  assert.match(p.id, /^c1:consultation:2026-12-27:[0-9a-f]{8}$/);
  assert.deepEqual([p.dasha, p.start, p.end, p.note], ['Rahu › Mercury; Rahu › Ketu', '2026-05-02', '2029-09-28', 'Change of work\nWait until May.\n\nThen apply.']);
  const c = readConsultation(p);
  assert.deepEqual([c.given, c.dashas, c.heading, c.text], ['2026-12-27', ['Rahu › Mercury', 'Rahu › Ketu'], 'Change of work', 'Wait until May.\n\nThen apply.']);
  assert.equal(writeConsultation(given, p).id, p.id); // changed in place
  assert.notEqual(writeConsultation({ ...given, given: '2026-12-28' }, p).id, p.id);
});

test('without periods it is for its day, and an older note has no heading', () => {
  const p = writeConsultation({ ...given, parts: [] });
  assert.deepEqual([p.dasha, p.start, p.end, readConsultation(p).dashas], ['', '2026-12-27', '2026-12-27', []]);
  const old = readConsultation({ id: 'c1:Rahu', dasha: 'Rahu', note: 'One\nTwo', start: '2020-01-01', end: '2021-01-01', updated: '2026-12-26T10:00:00Z' });
  assert.deepEqual([old.given, old.heading, old.text], ['2026-12-26', '', 'One\nTwo']);
});

test('the message has the dasha and its dates, then the consultation from the next line', () => {
  const list = [{ parts, given: 'x', heading: 'Work', text: 'Wait.' }, { parts: [], given: '2026-12-27', heading: '', text: 'Rest.' }];
  assert.equal(messageOf(list, (d) => d, true), 'Rahu › Ketu (2028-10-01 - 2029-09-28)\nRahu › Mercury (2026-05-02 - 2028-10-01)\n*Work*\nWait.\n\n2026-12-27\nRest.');
  assert.ok(messageOf(list, (d) => d).includes('\nWork\n'));
});

test('phone numbers for WhatsApp', () => {
  assert.deepEqual(['98160 12345', '098160-12345', '+91 98160 12345', '0044 7700 900123', '+1 (212) 555-0100', '919816012345', ''].map(dialable), ['919816012345', '919816012345', '919816012345', '447700900123', '12125550100', '919816012345', '']);
});
