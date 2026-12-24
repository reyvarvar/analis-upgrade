import type { PoissonAnalysis } from '@/types/match';

export interface Quotes {
  home?: number;
  draw?: number;
  away?: number;
  over25?: number;
  under25?: number;
}
function normalize(values: (number | undefined)[]) {
  if (!values.every((n) => n !== undefined && Number.isFinite(n) && n > 1))
    return null;
  const inv = values.map((n) => 1 / n!);
  const total = inv.reduce((a, b) => a + b, 0);
  return inv.map((n) => (100 * n) / total);
}

// Market probabilities are conditional on the quoted prices. Never feed
// these back into the independent price comparison in valueFinder.
export function reference(model: PoissonAnalysis, quotes: Quotes) {
  const result = normalize([quotes.home, quotes.draw, quotes.away]);
  const total = normalize([quotes.over25, quotes.under25]);
  const blend = (p: number, q: number) => +(0.25 * p + 0.75 * q).toFixed(2);
  const a = model.probabilities;
  return {
    market: result,
    marketOver: total?.[0] ?? null,
    probabilities: result
      ? {
          homeWin: blend(a.homeWin, result[0]),
          draw: blend(a.draw, result[1]),
          awayWin: blend(a.awayWin, result[2]),
        }
      : null,
    over25: total ? blend(model.overUnder.over25, total[0]) : null,
  };
}
