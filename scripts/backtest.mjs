import fallback from '../src/lib/math/plFallback.json' with { type: 'json' };
import {
  predictSeason,
  seasonYear,
  adjustedGoals,
} from '../src/lib/math/seasonModel.ts';
import fit from '../src/lib/math/pl.json' with { type: 'json' };
import { reference } from '../src/lib/math/market.ts';
import { findBestTarget } from '../src/lib/math/valueFinder.ts';
import { ratedGoals, finalRatings } from '../src/lib/math/ratings.ts';
// Node >=22.18. Each input file must describe one season and competition.
import { season } from './season.mjs';
import { estimate, history } from '../src/lib/math/form.ts';
import { runPoissonModel } from '../src/lib/math/poisson.ts';

function score(rows) {
  const avg = (fn) =>
    +(rows.reduce((s, r) => s + fn(r), 0) / rows.length).toFixed(5);
  return {
    n: rows.length,
    hits: rows.filter((r) => r.correct).length,
    accuracy: avg((r) => +r.correct),
    logLoss: avg((r) => -Math.log(Math.max(1e-12, r.p[r.actual]))),
    brier: avg((r) =>
      r.p.reduce((s, p, i) => s + (p - Number(i === r.actual)) ** 2, 0),
    ),
    overBrier: avg((r) => (r.over - Number(r.total > 2.5)) ** 2),
    overHits: rows.filter((r) => r.over > 0.5 === r.total > 2.5).length,
    draws: rows.filter((r) => r.actual === 1).length,
    meanDraw: avg((r) => r.p[1]),
  };
}

const files = process.argv.slice(2);
const teams = new Map();
const shots = files[0] === '--shots';
if (shots) files.shift();
if (shots && files[0] !== '--previous') throw Error('Use --shots --previous with a calibration season');
const carry = files[0] === '--previous';
let last = carry ? season(files.splice(0,2)[1], teams) : null;
const aggregate = {};
if (!files.length)
  throw Error('Provide season JSON files, one per competition and season');
for (const file of files) {
  const games = season(file, teams);
  const year = seasonYear(games[0].utcDate);
  if (last && (seasonYear(last[0].utcDate) !== year - 1 ||
      last.some(g => g.utcDate >= games[0].utcDate)))
    throw Error('Expected consecutive seasons, oldest first');
  const previous = last ? finalRatings(history(last, {id:-1, utcDate: games[0].utcDate})) : null;
  // Calibrate conversion only on last season. Never use target-match shots.
  let signal;
  if (shots) {
    const valid = m => ['HST','AST'].every(k => Number.isInteger(m.cards?.[k]) && m.cards[k]>=0);
    const sample = last.filter(valid);
    const count = sample.reduce((s,m)=>s+m.cards.HST+m.cards.AST,0);
    if (!count || !games.some(valid)) throw Error('Missing shots on target');
    const conversion = sample.reduce((s,m)=>s+m.score.fullTime.home+m.score.fullTime.away,0)/count;
    signal = m => valid(m) ? [
      0.3*m.score.fullTime.home + 0.7*m.cards.HST*conversion,
      0.3*m.score.fullTime.away + 0.7*m.cards.AST*conversion,
    ] : null;
  }
  if (carry) last = games;
  const results = {};
  const picks = [];
  const legacy = [];
  let priced = 0;
  for (const match of games) {
    // Date-only sources: exclude the entire day. Never pass the target score.
    const fixture = {
      id: match.id,
      utcDate: match.utcDate,
      homeTeam: match.homeTeam,
      awayTeam: match.awayTeam,
    };
    const prior = history(games, fixture);
    const base = estimate(prior, fixture);
    if (!base) continue;
    // A red card in a prior league fixture is not proof of a current suspension.
    const prevCards = [fixture.homeTeam.id, fixture.awayTeam.id].map((id) => {
      const last = prior.find(
        (m) => m.homeTeam.id === id || m.awayTeam.id === id,
      );
      return last.cards?.[last.homeTeam.id === id ? 'HR' : 'AR'];
    });
    const variants = { baseline: base, combined: ratedGoals(prior, fixture, undefined, undefined, previous, signal) };
    const projection =
      process.env.LEAGUE === 'PL'
        ? predictSeason(prior, fixture, variants.combined, previous ? fit : fallback)
        : null;
    if (
      process.env.LEAGUE === 'PL' &&
      seasonYear(match.utcDate) > fit.trainedThrough &&
      fit.seasons[seasonYear(match.utcDate) - 1]
    )
      variants.trained = projection ?? variants.combined;
    if (variants.trained)
      variants.pooled = adjustedGoals(variants.combined, projection);
    const models = {};
    for (const [label, e] of Object.entries(variants)) {
      const model = runPoissonModel(e.homeGoals, e.awayGoals);
      models[label] = model;
      const p = Object.values(model.probabilities).map((n) => n / 100);
      const { home: x, away: y } = match.score.fullTime;
      const actual = x > y ? 0 : x === y ? 1 : 2;
      const row = {
        p,
        actual,
        correct: p.indexOf(Math.max(...p)) === actual,
        total: x + y,
        over: model.overUnder.over25 / 100,
      };
      if (
        label === 'combined' &&
        prevCards.every((n) => Number.isInteger(n) && n >= 0)
      ) {
        const key = prevCards.some((n) => n > 0)
          ? 'previousRed'
          : 'noPreviousRed';
        (results[key] ??= []).push(row);
      }
      (results[label] ??= []).push(row);
      if (process.env.TRACE_DATE === fixture.utcDate)
        console.log(label, fixture.homeTeam.name, fixture.awayTeam.name, row);
    }
    if (
      match.odds &&
      ['home', 'draw', 'away', 'over25', 'under25'].some(
        (k) => Number.isFinite(match.odds[k]) && match.odds[k] > 1,
      )
    ) {
      const active = models.pooled ?? models.combined;
      const ref = reference(active, match.odds);
      if (ref.probabilities && ref.over25 !== null) {
        const row = results.combined.at(-1);
        for (const [key, values, over] of [
          ['market', ref.market, ref.marketOver],
          ['blend', Object.values(ref.probabilities), ref.over25],
        ]) {
          const p = values.map((n) => n / 100);
          (results[key] ??= []).push({
            ...row,
            p,
            over: over / 100,
            correct: p.indexOf(Math.max(...p)) === row.actual,
          });
        }
      }
      priced++;
      const candidates = findBestTarget(active, models.baseline, match.odds);
      const [pick] = candidates;
      const [old] = findBestTarget(
        models.combined,
        models.baseline,
        match.odds,
      );
      if (process.env.TRACE_DATE === fixture.utcDate)
        console.log('market and selection', ref, pick ?? 'skip');
      const { home: x, away: y } = match.score.fullTime;
      for (const [selection, list] of [
        [old, legacy],
        [pick, picks],
      ]) {
        if (!selection) continue;
        const won = {
          homeWin: x > y,
          awayWin: x < y,
          draw: x === y,
          over: x + y > 2.5,
          under: x + y < 2.5,
        }[selection.market];
        list.push({
          market: selection.market,
          won,
          net: won ? selection.odds - 1 : -1,
        });
      }
    }
  }
  for (const [k, rows] of Object.entries(results)) (aggregate[k] ??= []).push(...rows);
  if (priced) {
    console.log(
      'Priced',
      priced,
      'skipped',
      priced - picks.length,
      'old n/hits/net',
      legacy.length,
      legacy.filter((r) => r.won).length,
      legacy.reduce((s, r) => s + r.net, 0).toFixed(2),
    );
    const groups = ['all', 'homeWin', 'draw', 'awayWin', 'over', 'under'].map(
      (key) => {
        const rows = picks.filter((r) => key === 'all' || r.market === key);
        const units = rows.reduce((sum, r) => sum + r.net, 0);
        return {
          key,
          n: rows.length,
          hits: rows.filter((r) => r.won).length,
          units: +units.toFixed(2),
          roi: rows.length ? +((100 * units) / rows.length).toFixed(2) : null,
        };
      },
    );
    console.table(groups.filter((g) => g.n));
  }
  if (!Object.keys(results).length) throw Error('No eligible games');
  console.log(
    file,
    games.length,
    'games, always-home hits:',
    results.baseline.filter((r) => r.actual === 0).length,
  );
  console.table(
    Object.fromEntries(Object.entries(results).map(([k, v]) => [k, score(v)])),
  );
}

console.log('Aggregate', JSON.stringify(Object.fromEntries(Object.entries(aggregate).map(([k,rows])=>[k,score(rows)]))));
