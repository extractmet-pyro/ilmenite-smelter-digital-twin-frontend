import { test } from 'node:test';
import assert from 'node:assert/strict';
import { simTime, titleCase, fmt } from '../src/utils/format.js';

test('simTime formats hours as d hh:mm', () => {
  assert.equal(simTime(1.5), '01:30');
  assert.equal(simTime(26.25), '1d 02:15');
  assert.equal(simTime(null), '–');
});
test('titleCase', () => assert.equal(titleCase('slag_feo_pct'), 'Slag Feo Pct'));
test('fmt handles missing values', () => { assert.equal(fmt(undefined), '–'); assert.equal(fmt(NaN), '–'); });
