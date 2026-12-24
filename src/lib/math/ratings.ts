import type { MatchData } from '@/types/match';

export interface Rating {
  attack: number;
  defence: number;
  elo: number;
}
const fresh = (): Rating => ({ attack: 0, defence: 0, elo: 0 });
const limit = (x: number) => Math.min(5, Math.max(0.1, x));

export type Ratings = Map<number, Rating>;

// Bawa sebagian rating akhir musim lalu. Tim promosi mulai sedikit di bawah rata-rata.
export function carryOver(previous: Ratings | null, keep = 0.7) {
  return (id: number): Rating => {
    if (!previous?.size) return fresh();
    const old = previous.get(id);
    return old
      ? { attack: old.attack * keep, defence: old.defence * keep, elo: old.elo * keep }
      : { attack: -0.15, defence: -0.15, elo: -40 };
  };
}

// Replay the season oldest first. A surprise against a strong opponent
// matters more than the same score against a weak one.
function replay(
  games: MatchData[],
  rate: number,
  weight: number,
  start: (id: number) => Rating,
  signal?: (m: MatchData) => [number,number] | null,
) {
  const table: Ratings = new Map();
  const get = (id: number) => {
    if (!table.has(id)) table.set(id, start(id));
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
    const [sx,sy] = signal?.(m) ?? [x,y];
    const hx = surprise(sx - expected.homeGoals),
      ax = surprise(sy - expected.awayGoals);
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
  return { table, get, forecast };
}

export function ratedGoals(
  games: MatchData[],
  fixture: MatchData,
  rate = 0.05,
  weight = 0.35,
  previous: Ratings | null = null,
  signal?: (m: MatchData) => [number,number] | null,
) {
  const { get, forecast } = replay(games, rate, weight, carryOver(previous), signal);
  return forecast(get(fixture.homeTeam.id), get(fixture.awayTeam.id));
}

// games: hasil lengkap musim lalu, terbaru di depan (keluaran history()).
export function finalRatings(games: MatchData[], previous: Ratings | null = null) {
  return replay(games, 0.05, 0.35, carryOver(previous)).table;
}
