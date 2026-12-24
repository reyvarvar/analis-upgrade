import type { MatchData } from '@/types/match';

// Input has already passed history(): finished, valid regulation scores only.
export function previousSeasonSample(matches: MatchData[], clubs: 18 | 20) {
  const expected = clubs * (clubs - 1);
  const minimumPerClub = Math.ceil(0.9 * 2 * (clubs - 1));
  const played = new Map<number, number>();
  const fixtures = new Set<string>();
  const games = matches.filter(m => {
    if (m.stage && m.stage !== 'REGULAR_SEASON') return false;
    const home = m.homeTeam.id;
    const away = m.awayTeam.id;
    const key = home + ':' + away;
    if (home === away || fixtures.has(key)) return false;
    fixtures.add(key);
    for (const id of [home, away]) played.set(id, (played.get(id) ?? 0) + 1);
    return true;
  });
  const enough = games.length >= Math.ceil(expected * 0.95) &&
    played.size === clubs && [...played.values()].every(n => n >= minimumPerClub);
  return { games, expected, enough };
}
