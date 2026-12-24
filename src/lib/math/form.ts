import type { MatchData } from '@/types/match';

export function history(matches: MatchData[], fixture: MatchData) {
  const seen = new Set<number>();
  // Exclude all scores on the fixture's UTC calendar day.
  const kickoff = new Date(fixture.utcDate);
  const cutoff = Math.min(Date.now(), kickoff.setUTCHours(0, 0, 0, 0));
  return matches
    .filter((m) => {
      const score = m.score?.fullTime;
      if (
        seen.has(m.id) ||
        m.id === fixture.id ||
        m.status !== 'FINISHED' ||
        !(Date.parse(m.utcDate) < cutoff) ||
        !score ||
        (m.score?.duration && m.score.duration !== 'REGULAR') ||
        ![score.home, score.away].every((n) => Number.isInteger(n) && n! >= 0)
      )
        return false;
      seen.add(m.id);
      return true;
    })
    .sort((a, b) => Date.parse(b.utcDate) - Date.parse(a.utcDate));
}

export function form(games: MatchData[], id: number) {
  const rows = games
    .filter((m) => m.homeTeam.id === id || m.awayTeam.id === id)
    .map((m) => {
      const s = m.score!.fullTime!;
      const home = m.homeTeam.id === id;
      const gf = (home ? s.home : s.away)!;
      const ga = (home ? s.away : s.home)!;
      return { gf, ga, result: gf > ga ? 'W' : gf === ga ? 'D' : 'L' };
    });
  const summarize = (n: number) => {
    const sample = rows.slice(0, n);
    return {
      played: sample.length,
      results: sample.map((r) => r.result).join(''),
      gf: sample.reduce((sum, r) => sum + r.gf, 0),
      ga: sample.reduce((sum, r) => sum + r.ga, 0),
    };
  };
  return { last5: summarize(5), last10: summarize(10) };
}

// Smooth a short sample with five league-average games. The two windows overlap,
// so only the longer one feeds the model. These are estimates, not shot xG.
export function estimate(games: MatchData[], fixture: MatchData) {
  const home = form(games, fixture.homeTeam.id);
  const away = form(games, fixture.awayTeam.id);
  if (Math.min(home.last10.played, away.last10.played) < 5) return null;
  const avg = (side: 'home' | 'away') =>
    games.reduce((n, m) => n + m.score!.fullTime![side]!, 0) / games.length;
  const h = avg('home'),
    a = avg('away'),
    base = (h + a) / 2;
  if (!(h > 0 && a > 0)) return null;
  const strength = (team: typeof home, field: 'gf' | 'ga') =>
    (team.last10[field] + 5 * base) / ((team.last10.played + 5) * base);
  const cap = (v: number) => Math.max(0.1, Math.min(5, v));
  return {
    home,
    away,
    homeGoals: cap(h * strength(home, 'gf') * strength(away, 'ga')),
    awayGoals: cap(a * strength(away, 'gf') * strength(home, 'ga')),
  };
}
