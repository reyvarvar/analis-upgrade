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
import { reference } from '../src/lib/math/market.ts';
test('Remove proportional margin by market without substituting missing quotes', () => {
  const r = reference(model(60, 70), { home: 1.9, draw: 3.8, away: 3.8 });
  assert.deepEqual(r.market, [50, 25, 25]);
  assert.equal(r.probabilities.homeWin, 52.5);
  assert.equal(r.over25, null);
  assert.equal(reference(model(60, 70), { over25: 2, under25: 2 }).over25, 55);
});
import { ratedGoals } from '../src/lib/math/ratings.ts';
test('Rating is invariant to ordering of unrelated simultaneous matches', () => {
  const game = (h, a, x, y) => ({
    utcDate: '2026-01-01',
    homeTeam: { id: h },
    awayTeam: { id: a },
    score: { fullTime: { home: x, away: y } },
  });
  const a = game(1, 2, 2, 0),
    b = game(3, 4, 4, 1),
    upcoming = game(1, 4, 0, 0);
  assert.deepEqual(ratedGoals([a, b], upcoming), ratedGoals([b, a], upcoming));
});
