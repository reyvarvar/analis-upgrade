import type { PoissonAnalysis, TargetPick } from '@/types/match';

interface MarketOdds {
  home?: number;
  draw?: number;
  away?: number;
  over25?: number;
  under25?: number;
}

// The lower estimate is a sensitivity check, not a confidence interval.
// Requiring both models to clear the same thresholds limits fragile selections.
export function findBestTarget(
  model: PoissonAnalysis,
  baseline: PoissonAnalysis,
  odds: MarketOdds,
): TargetPick[] {
  const picks: TargetPick[] = [];
  function add(
    market: TargetPick['market'],
    marketDisplay: string,
    price: number | undefined,
    p: number,
    q: number,
  ) {
    if (
      !price ||
      !Number.isFinite(price) ||
      price <= 1 ||
      ![p, q].every((n) => Number.isFinite(n) && n >= 0 && n <= 100)
    )
      return;
    const floor = Math.min(p, q);
    const edge = floor - 100 / price;
    if (floor < 55 || edge < 3 || Math.abs(p - q) > 10) return;
    picks.push({
      market,
      marketDisplay,
      odds: price,
      probability: p,
      baselineProbability: q,
      edge: +edge.toFixed(2),
      evPercent: +(floor * price - 100).toFixed(2),
    });
  }
  const a = model.probabilities,
    b = baseline.probabilities;
  add('homeWin', 'Home Win', odds.home, a.homeWin, b.homeWin);
  add('draw', 'Draw', odds.draw, a.draw, b.draw);
  add('awayWin', 'Away Win', odds.away, a.awayWin, b.awayWin);
  const x = model.overUnder.over25,
    y = baseline.overUnder.over25;
  add('over', 'Over 2.5', odds.over25, x, y);
  add('under', 'Under 2.5', odds.under25, 100 - x, 100 - y);
  return picks
    .sort((a, b) => b.evPercent - a.evPercent || b.probability - a.probability)
    .slice(0, 1);
}
