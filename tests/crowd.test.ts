import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { renderShout, SHOUTS } from '../src/audio/crowd.ts';
import { Random } from '../src/core/random.ts';

const SAMPLE_RATE = 22050;
const cheer = renderShout(SHOUTS.cheer, SAMPLE_RATE, new Random(1));
const loudestOf = (samples: Float32Array): number => samples.reduce((peak, sample) => Math.max(peak, Math.abs(sample)), 0);

describe('crowd', () => {
  test('shouts are loud without distorting', () => {
    assert.ok(loudestOf(cheer) > 0.8 && loudestOf(cheer) <= 1);
  });

  test('a cheer dies away instead of stopping dead', () => {
    assert.ok(loudestOf(cheer.slice(-SAMPLE_RATE / 50)) < 0.1);
  });

  test('no two cheers are the same', () => {
    assert.notDeepEqual(cheer, renderShout(SHOUTS.cheer, SAMPLE_RATE, new Random(2)));
  });
});
