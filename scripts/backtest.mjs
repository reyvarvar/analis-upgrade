import { ratedGoals } from '../src/lib/math/ratings.ts';
// Node >=22.18. Each input file must describe one season and competition.
import { readFileSync } from 'node:fs';
import { estimate, history } from '../src/lib/math/form.ts';
import { runPoissonModel } from '../src/lib/math/poisson.ts';

function season(path) {
  const raw = JSON.parse(readFileSync(path, 'utf8'));
  const teams = new Map();
  function team(name) {
    if (typeof name !== 'string' || !name.trim()) throw Error('Missing team');
    if (!teams.has(name)) teams.set(name, teams.size + 1);
    return { id: teams.get(name), name };
  }
  const rows = Array.isArray(raw)
    ? raw
    : raw.matches
        .filter((m) => m.score?.ft)
        .map((m) => [m.date, m.team1, m.team2, ...m.score.ft]);
  const seen = new Set();
  return rows.map(([date, h, a, x, y], id) => {
    const key = JSON.stringify([date, h, a]);
    if (
      seen.has(key) ||
      h === a ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      new Date(date).toISOString().slice(0, 10) !== date ||
      ![x, y].every((n) => Number.isInteger(n) && n >= 0)
    )
      throw Error('Invalid match ' + key);
    seen.add(key);
    return {
      id,
      utcDate: date,
      homeTeam: team(h),
      awayTeam: team(a),
      score: { fullTime: { home: x, away: y } },
      status: 'FINISHED',
    };
  });
}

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
if (!files.length)
  throw Error('Provide season JSON files, one per competition and season');
for (const file of files) {
  const games = season(file);
  const results = {};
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
    const variants = { baseline: base, combined: ratedGoals(prior, fixture) };
    for (const [label, e] of Object.entries(variants)) {
      const model = runPoissonModel(e.homeGoals, e.awayGoals);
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
      (results[label] ??= []).push(row);
      if (process.env.TRACE_DATE === fixture.utcDate)
        console.log(label, fixture.homeTeam.name, fixture.awayTeam.name, row);
    }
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
