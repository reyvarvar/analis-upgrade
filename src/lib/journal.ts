export interface Result {
  id: number;
  kickoff: string;
  h: number;
  a: number;
}
export interface Entry {
  id: number;
  league: string;
  teams: string;
  kickoff: string;
  created: number;
  version: string;
  probabilities: number[];
  over: number;
  result?: Result;
}
interface ResponseData {
  match: {
    matchId: number;
    homeTeam: string;
    awayTeam: string;
    kickoff: string;
    leagueCode: string;
  };
  analysis: {
    modelVersion: string;
    poisson: {
      probabilities: { homeWin: number; draw: number; awayWin: number };
      overUnder: { over25: number };
    };
  };
}
export function record(entries: Entry[], data: ResponseData, now: number) {
  const { match: m, analysis: a } = data;
  if (
    !(now < Date.parse(m.kickoff)) ||
    entries.some((e) => e.id === m.matchId && e.league === m.leagueCode)
  )
    return entries;
  const p = a.poisson.probabilities;
  return [
    {
      id: m.matchId,
      league: m.leagueCode,
      teams: m.homeTeam + ' – ' + m.awayTeam,
      kickoff: m.kickoff,
      created: now,
      version: a.modelVersion,
      probabilities: [p.homeWin, p.draw, p.awayWin],
      over: a.poisson.overUnder.over25,
    },
    ...entries,
  ].slice(0, 500);
}
export function settle(entries: Entry[], league: string, results: Result[]) {
  return entries.map((e) => {
    if (e.league !== league || e.result) return e;
    const result = results.find(
      (r) =>
        r.id === e.id &&
        e.created < Date.parse(r.kickoff) &&
        [r.h, r.a].every((n) => Number.isInteger(n) && n >= 0),
    );
    return result ? { ...e, result } : e;
  });
}
export function report(entries: Entry[]) {
  let n = 0,
    hits = 0,
    overHits = 0,
    brier = 0,
    confidence = 0;
  for (const e of entries) {
    if (!e.result) continue;
    const { h, a } = e.result,
      actual = h > a ? 0 : h === a ? 1 : 2;
    const best = Math.max(...e.probabilities);
    n++;
    hits += Number(e.probabilities.indexOf(best) === actual);
    overHits += Number(e.over > 50 === h + a > 2.5);
    confidence += best;
    brier += e.probabilities.reduce(
      (sum, p, i) => sum + (p / 100 - Number(i === actual)) ** 2,
      0,
    );
  }
  return {
    n,
    hits,
    overHits,
    brier: n ? brier / n : null,
    confidence: n ? confidence / n : null,
  };
}

const key = 'analis.journal.v1';
export function readEntries(): Entry[] {
  const entries = JSON.parse(localStorage.getItem(key) ?? '[]');
  if (!Array.isArray(entries)) throw Error('Jurnal tidak valid');
  return entries;
}
export function saveEntries(entries: Entry[]) {
  localStorage.setItem(key, JSON.stringify(entries));
  window.dispatchEvent(new Event('journal-change'));
}
export function remember(data: ResponseData) {
  try {
    saveEntries(record(readEntries(), data, Date.now()));
  } catch {
    window.dispatchEvent(new Event('journal-error'));
  }
}
