import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { AT_EASE } from '../src/scene/action.ts';
import { moodOf } from '../src/scene/moods.ts';

describe('faces', () => {
  test('a player with nothing going on smirks', () => {
    assert.equal(moodOf(AT_EASE), 'smirk');
  });

  test('effort shows as gritted teeth', () => {
    assert.equal(moodOf({ ...AT_EASE, stance: 'slide' }), 'gritted');
    assert.equal(moodOf({ ...AT_EASE, isSprinting: true }), 'gritted');
    assert.equal(moodOf({ ...AT_EASE, charge: 0.5 }), 'gritted');
  });

  test('a goal splits the teams into grins and long faces', () => {
    assert.equal(moodOf({ ...AT_EASE, celebratingFor: 1 }), 'grin');
    assert.equal(moodOf({ ...AT_EASE, hasConceded: true }), 'gutted');
  });

  test('a flattened player is dazed, even while their team celebrates', () => {
    assert.equal(moodOf({ ...AT_EASE, stance: 'down', celebratingFor: 1 }), 'dazed');
  });
});
