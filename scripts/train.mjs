// Fit a ridge-regularised Poisson regression by gradient descent on prior games.
// Arguments: final training season start year, followed by complete PL seasons.
import { season } from './season.mjs';
import { history, estimate } from '../src/lib/math/form.ts';
import { ratedGoals, finalRatings } from '../src/lib/math/ratings.ts';
import { club, design, seasonYear } from '../src/lib/math/seasonModel.ts';

const [, , cutoff, ...files] = process.argv;
const trainedThrough = Number(cutoff);
const seasons = {};
const rows = [];
let previous, lastRatings = null;
const teams = new Map();
for (const file of files) {
  const games = season(file, teams);
  const year = seasonYear(games[0].utcDate);
  const totals = new Map();
  const pairings = new Set();
  const record = (name) => {
    const key = club(name);
    if (!totals.has(key)) totals.set(key, [0, 0]);
    return totals.get(key);
  };
  if (previous !== undefined && year !== previous + 1)
    throw Error('Provide consecutive seasons oldest first');
  previous = year;
  let goals = 0;
  for (const m of games) {
    // The delayed 2019/20 season ended in July 2020.
    if (
      seasonYear(m.utcDate) !== year &&
      !(year === 2019 && m.utcDate.startsWith('2020-07'))
    )
      throw Error('Mixed seasons');
    const h = record(m.homeTeam.name),
      a = record(m.awayTeam.name);
    const { home: x, away: y } = m.score.fullTime;
    h[0] += x;
    h[1] += y;
    a[0] += y;
    a[1] += x;
    goals += x + y;
    pairings.add(club(m.homeTeam.name) + '/' + club(m.awayTeam.name));
  }
  if (games.length !== 380 || totals.size !== 20 || pairings.size !== 380)
    throw Error('Incomplete Premier League season ' + file);
  if (year <= trainedThrough && seasons[year - 1]) {
    for (const m of games) {
      const prior = history(games, m);
      if (!estimate(prior, m)) continue;
      const inputs = design(prior, m, ratedGoals(prior, m, undefined, undefined, lastRatings), seasons);
      if (!inputs) continue;
      rows.push(
        [inputs[0], m.score.fullTime.home],
        [inputs[1], m.score.fullTime.away],
      );
    }
  }
  lastRatings = finalRatings(history(games, {id:-1, utcDate: (year + 1) + '-08-01'}));
  seasons[year] = Object.fromEntries(
    [...totals]
      .sort()
      .map(([name, arr]) => [
        name,
        arr.map((n) => +((n - goals / 20) / 38).toFixed(6)),
      ]),
  );
}
if (!rows.length || !seasons[trainedThrough])
  throw Error('Training cutoff or samples missing');
const weights = Array(rows[0][0].length).fill(0);
for (let k = 0; k < 900; k++) {
  const grad = weights.map((v, i) => (i > 1 ? 12 * v : 0));
  for (const [f, y] of rows) {
    let z = 0;
    for (let j = 0; j < f.length; j++) z += f[j] * weights[j];
    const delta = Math.exp(z) - y;
    for (let j = 0; j < f.length; j++) grad[j] += delta * f[j];
  }
  for (let j = 0; j < weights.length; j++)
    weights[j] -= (0.3 * grad[j]) / rows.length;
}
if (!weights.every(Number.isFinite)) throw Error('Fit diverged');
const goalMean = (rows.reduce((sum, row) => sum + row[1], 0) * 2) / rows.length;
console.log(
  JSON.stringify(
    {
      goalMean,
      trainedThrough,
      rows: rows.length / 2,
      weights: weights.map((n) => +n.toFixed(9)),
      seasons,
    },
    null,
    2,
  ),
);
