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

test('one message names every level with its dates, and does not repeat those just written', () => {
  const dates = { Rahu: ['2020', '2038'], 'Rahu › Ketu': ['2028', '2029'], 'Rahu › Mercury': ['2026', '2028'], 'Rahu › Mercury › Sun': ['2027', '2028'], Ketu: ['1', '2'] };
  const datesOf = (d) => (dates[d] ? { start: dates[d][0], end: dates[d][1] } : {});
  const c = (heading, text, ...dashas) => ({ given: '2030', heading, text, parts: dashas.map((dasha) => ({ dasha, start: '9', end: '9', ...datesOf(dasha) })) });
  const send = (list, bold) => messageOf(list, datesOf, (d) => d, bold);
  assert.equal(send([c('Break', 'Rest.', 'Rahu › Ketu'), c('', 'Deep.', 'Rahu › Mercury › Sun'), c('Work', 'Wait.\nApply.', 'Rahu › Mercury'), c('Day', 'Pray.')], true),
    '*Mahadasha: Rahu* (2020 - 2038)\n*Antardasha: Mercury* (2026 - 2028)\n*Work*\nWait.\nApply.\n\n*Pratyantar: Sun* (2027 - 2028)\nDeep.\n\n*Antardasha: Ketu* (2028 - 2029)\n*Break*\nRest.\n\n*2030*\n*Day*\nPray.');
  assert.equal(send([c('One', 'a', 'Rahu'), c('Two', 'b', 'Rahu')]).match(/Mahadasha: Rahu \(2020 - 2038\)/g).length, 2);
  assert.equal(send([c('Both', 'a', 'Rahu › Mercury', 'Rahu › Ketu')]), 'Mahadasha: Rahu (2020 - 2038)\nAntardasha: Mercury (2026 - 2028)\nAntardasha: Ketu (2028 - 2029)\nBoth\na');
  assert.equal(send([c('', 'a', 'Yogini: Mangala › Pingala')]), 'Yogini Mahadasha: Mangala\nYogini Antardasha: Pingala (9 - 9)\na');
});

test('phone numbers for WhatsApp', () => {
  assert.deepEqual(['98160 12345', '098160-12345', '+91 98160 12345', '0044 7700 900123', '+1 (212) 555-0100', '919816012345', ''].map(dialable), ['919816012345', '919816012345', '919816012345', '447700900123', '12125550100', '919816012345', '']);
});
