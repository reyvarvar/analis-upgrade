import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  predictSeason,
  adjustedGoals,
  club,
  seasonYear,
} from '../src/lib/math/seasonModel.ts';
import fit from '../src/lib/math/pl.json' with { type: 'json' };

const fixture = {
  utcDate: '2026-12-21',
  homeTeam: { name: 'Chelsea FC' },
  awayTeam: { name: 'Aston Villa FC' },
};
const rating = { homeGoals: 1.7, awayGoals: 1.2 };
test('Match aliases and delayed season', () => {
  assert.equal(club('Manchester United FC'), club('Man United'));
  assert.equal(club('Nottingham Forest FC'), club("Nott'm Forest"));
  assert.equal(seasonYear('2020-07-26'), 2019);
});
test('Use only the prior completed season and never apply the fit in-sample', () => {
  const predict = (date, model) =>
    predictSeason([], { ...fixture, utcDate: date }, rating, model);
  const result = predict('2025-10-01', fit);
  assert.ok(result?.homeGoals > 0);
  assert.deepEqual(
    result,
    predict('2025-10-01', { ...fit, seasons: { 2024: fit.seasons[2024] } }),
  );
  assert.equal(predict('2021-10-01', fit), null);
  assert.equal(predict('2030-10-01', fit), null);
  assert.equal(adjustedGoals(rating, null), rating);
});
test('No prior for either side means no adjustment', () => {
  const newcomer = {
    ...fixture,
    homeTeam: { name: 'Ipswich' },
    awayTeam: { name: 'Hull City' },
  };
  assert.equal(predictSeason([], newcomer, rating, fit), null);
});
