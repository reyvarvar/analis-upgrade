import type { PoissonAnalysis } from '@/types/match';

function factorial(n: number): number {
  let result = 1;
  for (let i = 2; i <= n; i += 1) result *= i;
  return result;
}

function poissonProbability(lambda: number, goals: number): number {
  return (Math.pow(lambda, goals) * Math.exp(-lambda)) / factorial(goals);
}

function percent(value: number): number {
  return Number((value * 100).toFixed(2));
}

export function runPoissonModel(homeXg: number, awayXg: number): PoissonAnalysis {
  const safeHome = Number.isFinite(homeXg) && homeXg >= 0 ? homeXg : 0;
  const safeAway = Number.isFinite(awayXg) && awayXg >= 0 ? awayXg : 0;
  const maxGoals = 24;
  const matrix: number[][] = [];

  for (let home = 0; home <= maxGoals; home += 1) {
    matrix[home] = [];
    for (let away = 0; away <= maxGoals; away += 1) {
      matrix[home][away] =
        poissonProbability(safeHome, home) * poissonProbability(safeAway, away);
    }
  }

  let homeWin = 0;
  let draw = 0;
  let awayWin = 0;
  let over05 = 0;
  let over15 = 0;
  let over25 = 0;
  let over35 = 0;
  let bttsYes = 0;
  const likelyScores: PoissonAnalysis['likelyScores'] = [];

  for (let home = 0; home <= maxGoals; home += 1) {
    for (let away = 0; away <= maxGoals; away += 1) {
      const probability = matrix[home][away];
      const totalGoals = home + away;

      if (home > away) homeWin += probability;
      else if (home === away) draw += probability;
      else awayWin += probability;

      if (totalGoals > 0.5) over05 += probability;
      if (totalGoals > 1.5) over15 += probability;
      if (totalGoals > 2.5) over25 += probability;
      if (totalGoals > 3.5) over35 += probability;
      if (home > 0 && away > 0) bttsYes += probability;

      likelyScores.push({
        score: `${home}-${away}`,
        homeGoals: home,
        awayGoals: away,
        probability: percent(probability),
      });
    }
  }

  likelyScores.sort((a, b) => b.probability - a.probability);

  return {
    homeXg: Number(safeHome.toFixed(2)),
    awayXg: Number(safeAway.toFixed(2)),
    probabilities: {
      homeWin: percent(homeWin),
      draw: percent(draw),
      awayWin: percent(awayWin),
    },
    overUnder: {
      over05: percent(over05),
      over15: percent(over15),
      over25: percent(over25),
      over35: percent(over35),
    },
    btts: {
      yes: percent(bttsYes),
      no: percent(1 - bttsYes),
    },
    likelyScores: likelyScores.slice(0, 10),
    expectedGoals: {
      home: Number(safeHome.toFixed(2)),
      away: Number(safeAway.toFixed(2)),
    },
  };
}

export function oddsToImpliedProbability(odds: number): number {
  if (!Number.isFinite(odds) || odds <= 0) return 0;
  return Number(((1 / odds) * 100).toFixed(2));
}

export function probabilityToFairOdds(probability: number): number {
  if (!Number.isFinite(probability) || probability <= 0) return 0;
  return Number((100 / probability).toFixed(2));
}