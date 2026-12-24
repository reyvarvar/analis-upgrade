import type { MatchData } from '@/types/match';

interface Rating {
  attack: number;
  defence: number;
  elo: number;
}
const fresh = (): Rating => ({ attack: 0, defence: 0, elo: 0 });
const limit = (x: number) => Math.min(5, Math.max(0.1, x));

// Replay the season oldest first. A surprise against a strong opponent
// matters more than the same score against a weak one.
export function ratedGoals(
  games: MatchData[],
  fixture: MatchData,
  rate = 0.05,
  weight = 0.35,
) {
  const table = new Map<number, Rating>();
  const get = (id: number) => {
    if (!table.has(id)) table.set(id, fresh());
    return table.get(id)!;
  };
  let homeSum = 0,
    awaySum = 0,
    n = 0;
  // Multiple games can share a kickoff. Freeze league means for the entire
  // timestamp, so the order of unrelated fixtures in a provider feed is immaterial.
  let batchTime = -Infinity,
    batchHome = 0,
    batchAway = 0,
    batchSize = 0;
  function flush() {
    homeSum += batchHome;
    awaySum += batchAway;
    n += batchSize;
    batchHome = batchAway = batchSize = 0;
  }
  function forecast(h: Rating, a: Rating) {
    const home = (homeSum + 15) / (n + 10),
      away = (awaySum + 12) / (n + 10);
    const gap = (h.elo - a.elo) / 400;
    return {
      homeGoals: limit(
        home * Math.exp((1 - weight) * (h.attack - a.defence) + weight * gap),
      ),
      awayGoals: limit(
        away * Math.exp((1 - weight) * (a.attack - h.defence) - weight * gap),
      ),
    };
  }
  for (const m of [...games].reverse()) {
    const timestamp = Date.parse(m.utcDate);
    if (timestamp !== batchTime) {
      flush();
      batchTime = timestamp;
    }
    const h = get(m.homeTeam.id),
      a = get(m.awayTeam.id);
    const x = m.score!.fullTime!.home!,
      y = m.score!.fullTime!.away!;
    const expected = forecast(h, a);
    const surprise = (v: number) => rate * Math.max(-2, Math.min(2, v));
    const hx = surprise(x - expected.homeGoals),
      ax = surprise(y - expected.awayGoals);
    const delta =
      24 *
      ((x === y ? 0.5 : x > y ? 1 : 0) -
        1 / (1 + 10 ** ((a.elo - h.elo - 50) / 400)));
    h.elo += delta;
    a.elo -= delta;
    h.attack += hx;
    a.defence -= hx;
    a.attack += ax;
    h.defence -= ax;
    batchHome += x;
    batchAway += y;
    batchSize++;
  }
  flush();
  return forecast(get(fixture.homeTeam.id), get(fixture.awayTeam.id));
}
