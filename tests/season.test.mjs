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
import { record, settle, report } from '../src/lib/journal.ts';
test('Record first pre-match forecast only and evaluate the matching league', () => {
  const m = {
    matchId: 4,
    leagueCode: 'PL',
    kickoff: '2026-01-01',
    homeTeam: 'A',
    awayTeam: 'B',
  };
  const data = {
    match: m,
    analysis: {
      modelVersion: 'test',
      poisson: {
        probabilities: { homeWin: 60, draw: 20, awayWin: 20 },
        overUnder: { over25: 52 },
      },
    },
  };
  const t = Date.parse(m.kickoff);
  assert.equal(record([], data, t).length, 0);
  const rows = record([], data, t - 100);
  assert.equal(Object.hasOwn(rows[0], 'candidate'), false);
  const legacy = {...rows[0], candidate: {market:'draw', odds:3, probability:35}};
  assert.deepEqual(validateEntries([legacy]), [legacy]);
  assert.equal(record(rows, data, t - 10), rows);
  const r = { id: 4, kickoff: m.kickoff, h: 2, a: 1 };
  assert.equal(report(settle(rows, 'SA', [r])).n, 0);
  assert.equal(report(settle(rows, 'PL', [{ ...r, a: null }])).n, 0);
  const stats = report(settle(rows, 'PL', [r]));
  assert.equal(stats.hits, 1);
  assert.equal(stats.overHits, 1);
  assert.ok(Math.abs(stats.brier - 0.24) < 1e-8);
});

import {paired, validateEntries} from '../src/lib/journal.ts';
test('Journal validates legacy rows and compares only paired games', () => {
  const row = {id:1,league:'PL',teams:'A – B',created:1,kickoff:'2025-01-01',version:'v1',probabilities:[50,25,25],over:45,result:{id:1,kickoff:'2025-01-01',h:1,a:0}};
  assert.equal(paired(validateEntries([row])).model.n,0);
  const pair = paired(validateEntries([{...row,market:[60,20,20]}]));
  assert.equal(pair.model.n,1);
  assert.ok(pair.market.logLoss < pair.model.logLoss);
  assert.throws(()=>validateEntries([row,row]));
  assert.throws(()=>validateEntries([{...row,market:[20,20,20]}]));
  assert.throws(()=>validateEntries([{...row,prices:['bad']}]));
});

import {history} from '../src/lib/math/form.ts';
import {carryOver, finalRatings} from '../src/lib/math/ratings.ts';
test('Exclude earlier results on the same UTC day and regress prior ratings',()=>{
  const match = {id:1,status:'FINISHED',utcDate:'2024-01-04T12:00Z',homeTeam:{id:5},awayTeam:{id:7},score:{fullTime:{home:4,away:1}}};
  assert.equal(history([match],{id:3,utcDate:'2024-01-04T21:00Z'}).length,0);
  const table=finalRatings([match]);
  assert.equal(carryOver(table)(5).elo,table.get(5).elo*0.7);
  assert.equal(carryOver(table)(8).elo,-40);
});

import { previousSeasonSample } from '../src/lib/previousSeason.ts';

test('Prior season requires 95% league coverage and adequate history for every club', () => {
  for (const clubs of [18, 20]) {
    const teams = Array.from({length:clubs}, (_, id) => ({id:id+1}));
    // Each round removes one match per club at home and one away.
    const games = Array.from({length:clubs-1}, (_, round) =>
      teams.map((homeTeam, i) => ({
        homeTeam, awayTeam:teams[(i+round+1)%clubs], stage:'REGULAR_SEASON',
      }))).flat();
    const minimum = Math.ceil(games.length * 0.95);
    const enough = rows => previousSeasonSample(rows, clubs).enough;
    assert.equal(enough(games.slice(1)), true);
    assert.equal(enough(games.slice(0, minimum)), true);
    const short = games.slice(0, minimum-1);
    assert.equal(enough([...short, games[0], {...games.at(-1), stage:'PLAYOFFS'}]), false);
    assert.equal(enough(games.filter((m,i) => m.homeTeam.id !== 1 || i >= 4*clubs)), false);
  }
});
