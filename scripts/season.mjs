import { readFileSync } from 'node:fs';
import { club } from '../src/lib/math/seasonModel.ts';
export function season(path, teams = new Map()) {
  const raw = JSON.parse(readFileSync(path, 'utf8'));

  function team(name) {
    if (typeof name !== 'string' || !name.trim()) throw Error('Missing team');
    const key = club(name);
    if (!teams.has(key)) teams.set(key, teams.size + 1);
    return { id: teams.get(key), name };
  }
  const rows = Array.isArray(raw)
    ? raw
    : raw.matches
        .filter((m) => m.score?.ft)
        .map((m) => [m.date, m.team1, m.team2, ...m.score.ft]);
  const seen = new Set();
  return rows.map(([date, h, a, x, y, odds, cards], id) => {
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
      odds,
      cards,
      homeTeam: team(h),
      awayTeam: team(a),
      score: { fullTime: { home: x, away: y } },
      status: 'FINISHED',
    };
  });
}
