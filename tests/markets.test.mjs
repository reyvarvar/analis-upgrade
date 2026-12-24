import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findBestTarget } from '../src/lib/math/valueFinder.ts';
const model = (homeWin, over25) => ({
  probabilities: { homeWin, draw: 20, awayWin: 80 - homeWin },
  overUnder: { over25 },
});
test('Choose only the highest lower-model EV among eligible prices', () => {
  const picks = findBestTarget(model(70, 80), model(68, 77), {
    home: 1.6,
    over25: 1.8,
  });
  assert.equal(picks.length, 1);
  assert.equal(picks[0].market, 'over');
  assert.equal(picks[0].evPercent, 38.6);
});
test('Skip unsupported prices, low returns and unstable projections', () => {
  for (const [p, q, price] of [
    [80, 60, 2],
    [80, 78, 1.2],
    [45, 45, 5],
    [80, 78, Infinity],
    [60, 59, undefined],
  ]) {
    assert.deepEqual(
      findBestTarget(model(40, p), model(40, q), { over25: price }),
      [],
    );
  }
});
