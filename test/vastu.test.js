import test from 'node:test';
import assert from 'node:assert/strict';
import { judge, placeStairs, readDoor, readDoors, readStairs, ROOMS, verdict, ZONES } from '../src/vastu.js';

test('every room rule names real zones, each only once', () => {
  for (const [room, [, best, good, avoid]] of Object.entries(ROOMS)) {
    const zones = [best, good, avoid].join(' ').split(' ').filter(Boolean);
    assert.ok(zones.every((z) => ZONES[z]), room);
    assert.equal(new Set(zones).size, zones.length, room);
  }
});

test('a well placed home scores high and a badly placed one low, worst first', () => {
  const good = judge({ door: 'East 3', shape: 'Square', se: 'Kitchen', sw: 'Main bedroom', ne: 'Puja room', nw: 'Toilet' });
  assert.equal(good.score, 100);
  const fault = judge({ door: 'East 3', shape: 'Square', se: 'Kitchen', sw: 'Main bedroom', ne: 'Toilet' });
  assert.equal(verdict(fault.score), 'Mixed');
  const bad = judge({ door: 'South 7', ne: 'Toilet, Kitchen', sw: 'Living room', n: 'Living room' });
  assert.ok(bad.score < 20);
  assert.equal(verdict(bad.score), 'Weak');
  assert.equal(bad.findings[0].mark, 0);
  assert.ok(bad.findings[0].help);
});

test('nothing entered gives no score, and unknown words are ignored', () => {
  assert.equal(judge({}).score, null);
  assert.equal(judge({ ne: 'Swimming pool', door: 'Up 4', shape: 'Round' }).score, null);
  assert.equal(readDoor('East 9'), null);
  assert.deepEqual(readDoor('West'), { wall: 'w', name: 'West', part: 0 });
});

test('several doors and the stairs are read, moved and judged', () => {
  const home = { door: 'Not set; North 4; South 7', ne: 'Puja room, Staircase, Bathroom (no toilet)' };
  assert.deepEqual(readDoors(home), { main: '', others: ['North 4', 'South 7'] });
  assert.deepEqual(readStairs(home), { zone: 'ne', turn: '', rise: '' });
  assert.equal(judge(home).findings.filter((f) => f.what === 'Other door').length, 2);
  placeStairs(home, { zone: 'sw', turn: 'anticlockwise', rise: 'west' });
  assert.equal(home.ne, 'Puja room, Bathroom (no toilet)');
  assert.equal(home.sw, 'Staircase (anticlockwise; rising west)');
  assert.deepEqual(readStairs(home), { zone: 'sw', turn: 'anticlockwise', rise: 'west' });
  assert.deepEqual(judge(home).findings.filter((f) => /^Stair/.test(f.what)).map((f) => f.mark).sort(), [0.2, 1, 1]);
  placeStairs(home, { zone: '', turn: '', rise: '' });
  assert.equal(home.sw, '');
});
