import test from 'node:test';
import assert from 'node:assert/strict';
import { judge, readDoor, ROOMS, verdict, ZONES } from '../src/vastu.js';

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
