import type { PoissonAnalysis, TargetPick } from '@/types/match';

export interface MarketOdds {
  home: number;
  draw: number;
  away: number;
  over25: number;
  under25: number;
  bttsYes: number;
  bttsNo: number;
}

function impliedProbability(odds: number): number {
  if (!Number.isFinite(odds) || odds <= 0) return 0;
  return (1 / odds) * 100;
}

function edge(modelProbability: number, odds: number): number {
  const modelPct = Number(modelProbability);
  const impliedPct = impliedProbability(odds);

  if (!Number.isFinite(modelPct) || !Number.isFinite(impliedPct)) {
    return 0;
  }

  return Number((modelPct - impliedPct).toFixed(2));
}

function recommendation(value: number): TargetPick['recommendation'] {
  if (value >= 5) return 'STRONG_BUY';
  if (value >= 2) return 'BUY';
  if (value >= -2) return 'NEUTRAL';
  return 'SELL';
}

function makePick(
  market: TargetPick['market'],
  marketDisplay: string,
  probability: number,
  odds: number,
): TargetPick {
  const safeProbability = Number.isFinite(probability) ? probability : 0;
  const safeOdds = odds;
  const pickEdge = edge(safeProbability, safeOdds);

  return {
    market,
    marketDisplay,
    odds: safeOdds,
    probability: safeProbability,
    edge: pickEdge,
    recommendation: recommendation(pickEdge),
  };
}

/** Find all value picks, ordered from highest edge to lowest edge. */
export function findBestTarget(
  analysis: PoissonAnalysis,
  odds: Partial<MarketOdds>,
): TargetPick[] {
  const picks: TargetPick[] = [];
  function add(
    market: TargetPick['market'],
    label: string,
    probability: number,
    price?: number,
  ) {
    if (price && Number.isFinite(price) && price > 1)
      picks.push(makePick(market, label, probability, price));
  }
  add('homeWin', 'Home Win', analysis.probabilities.homeWin, odds.home);
  add('draw', 'Draw', analysis.probabilities.draw, odds.draw);
  add('awayWin', 'Away Win', analysis.probabilities.awayWin, odds.away);
  add('over', 'Over 2.5', analysis.overUnder.over25, odds.over25);
  add('under', 'Under 2.5', 100 - analysis.overUnder.over25, odds.under25);
  add('btts-yes', 'BTTS Yes', analysis.btts.yes, odds.bttsYes);
  add('btts-no', 'BTTS No', analysis.btts.no, odds.bttsNo);
  return picks.sort((a, b) => b.edge - a.edge);
}
