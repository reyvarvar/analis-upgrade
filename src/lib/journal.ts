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
  market?: number[] | null;
  prices?: (number | null)[];
  candidate?: {market: string; odds: number; probability: number} | null;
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
    reference?: {market: number[] | null};
    odds?: {markets: {h2h?: {home:number; draw:number; away:number} | null; totals?: {over:number; under:number} | null}} | null;
    bestValue?: {market:string; odds:number; probability:number}[];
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
  const quotes = a.odds?.markets;
  const pick = a.bestValue?.[0];
  return [
    {
      market: a.reference?.market?.slice() ?? null,
      prices: [quotes?.h2h?.home, quotes?.h2h?.draw, quotes?.h2h?.away, quotes?.totals?.over, quotes?.totals?.under].map(v=>v ?? null),
      candidate: pick ? {market:pick.market, odds:pick.odds, probability:pick.probability} : null,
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
    confidence = 0, loss = 0;
  for (const e of entries) {
    if (!e.result) continue;
    const { h, a } = e.result,
      actual = h > a ? 0 : h === a ? 1 : 2;
    const best = Math.max(...e.probabilities);
    n++;
    hits += Number(e.probabilities.indexOf(best) === actual);
    overHits += Number(e.over > 50 === h + a > 2.5);
    confidence += best;
    loss -= Math.log(Math.max(1e-12, e.probabilities[actual]/100));
    brier += e.probabilities.reduce(
      (sum, p, i) => sum + (p / 100 - Number(i === actual)) ** 2,
      0,
    );
  }
  return {
    n,
    hits,
    overHits,
    logLoss: n ? loss/n : null,
    brier: n ? brier / n : null,
    confidence: n ? confidence / n : null,
  };
}

const key = 'analis.journal.v1';
export function readEntries(): Entry[] {
  const entries = JSON.parse(localStorage.getItem(key) ?? '[]');
  return validateEntries(entries);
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

export function paired(entries: Entry[]) {
  const rows = entries.filter(e => e.result && e.market);
  return {
    model: report(rows),
    market: report(rows.map(e => ({...e, probabilities: e.market!}))),
  };
}

export function validateEntries(raw: unknown): Entry[] {
  const invalid = () => { throw Error('Format jurnal tidak valid.'); };
  if (!Array.isArray(raw) || raw.length > 500) return invalid();
  const percent = (v:number) => Number.isFinite(v) && v >= 0 && v <= 100;
  const price = (v:number) => Number.isFinite(v) && v > 1;
  const triple = (p:number[]) => Array.isArray(p) && p.length === 3 &&
    p.every(percent) && Math.abs(p[0]+p[1]+p[2]-100) < 0.2;
  const valid = (s:string) => typeof s === 'string' && s.length > 0 && s.length <= 300;
  const seen = new Set<string>();
  return raw.map((e:Entry) => {
    if (!e || !Number.isSafeInteger(e.id) || e.id <= 0 ||
        !['PL','PD','FL1','BL1','SA','CL','PPL'].includes(e.league) ||
        !valid(e.teams) || !valid(e.version) || !valid(e.kickoff) ||
        !Number.isSafeInteger(e.created) || e.created < 0 || !(e.created < Date.parse(e.kickoff)) ||
        !triple(e.probabilities) || !percent(e.over) ||
        (e.market != null && !triple(e.market)) ||
        (e.prices !== undefined && (!Array.isArray(e.prices) || e.prices.length !== 5 ||
          !e.prices.every(v => v === null || price(v)))) ||
        (e.candidate != null && (!valid(e.candidate.market) || !price(e.candidate.odds) || !percent(e.candidate.probability))) ||
        (e.result !== undefined && (!e.result || e.result.id !== e.id || !valid(e.result.kickoff) ||
          !(e.created < Date.parse(e.result.kickoff)) ||
          ![e.result.h,e.result.a].every(n => Number.isSafeInteger(n) && n >= 0)))) return invalid();
    const id = e.league + ':' + e.id;
    if (seen.has(id)) return invalid();
    seen.add(id);
    return e;
  });
}
