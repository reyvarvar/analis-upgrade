import type { MatchData } from '@/types/match';

type RecordPair = number[];
export interface SeasonModel {
  trainedThrough: number;
  rows: number;
  goalMean: number;
  weights: number[];
  seasons: Record<string, Record<string, RecordPair>>;
}

export function club(name: string) {
  const key = name
    .toLowerCase()
    .replace(/\b(afc|fc)\b/g, '')
    .replace(/[^a-z]/g, '');
  const alias: Record<string, string> = {
    mancity: 'manchestercity',
    manunited: 'manchesterunited',
    manutd: 'manchesterunited',
    nottmforest: 'nottinghamforest',
    brighton: 'brightonhovealbion',
    wolves: 'wolverhamptonwanderers',
    tottenham: 'tottenhamhotspur',
    newcastle: 'newcastleunited',
    westham: 'westhamunited',
    leeds: 'leedsunited',
    leedsutd: 'leedsunited',
    hull: 'hullcity',
    coventry: 'coventrycity',
    ipswich: 'ipswichtown',
    leicester: 'leicestercity',
    luton: 'lutontown',
    sheffieldutd: 'sheffieldunited',
  };
  return alias[key] ?? key;
}

export function seasonYear(date: string) {
  if (date.startsWith('2020-07')) return 2019;
  const d = new Date(date);
  return d.getUTCFullYear() - Number(d.getUTCMonth() < 6);
}

// Per-side features. Only use statistics from seasons completed before kickoff.
// A missing club in a complete prior season is treated as a newcomer.
export function design(
  games: MatchData[],
  fixture: MatchData,
  rating: { homeGoals: number; awayGoals: number },
  seasons: SeasonModel['seasons'],
) {
  const year = seasonYear(fixture.utcDate);
  const prev = seasons[year - 1];
  if (!prev || Object.keys(prev).length !== 20 || Object.values(prev).some(pair=>pair.length!==2 || !pair.every(Number.isFinite))) return null;
  const home = club(fixture.homeTeam.name),
    away = club(fixture.awayTeam.name);
  if (!home || !away || home === away || (!prev[home] && !prev[away]))
    return null;
  const maturity = Math.min(1, games.length / 380);
  function side(team: string, other: string, atHome: boolean) {
    const [gf, ga] = prev[team] ?? [0, 0];
    const [oppGF, oppGA] = prev[other] ?? [0, 0];
    const rate = atHome ? rating.homeGoals : rating.awayGoals;
    const reverse = atHome ? rating.awayGoals : rating.homeGoals;
    const attack = Math.log(rate / (atHome ? 1.5 : 1.2)),
      defence = Math.log(reverse / (atHome ? 1.2 : 1.5));
    return [
      1,
      Number(atHome),
      attack,
      defence,
      gf,
      ga,
      oppGF,
      oppGA,
      Number(!prev[team]),
      Number(!prev[other]),
      maturity * attack,
      maturity * defence,
      maturity * gf,
      maturity * oppGA,
    ];
  }
  return [side(home, away, true), side(away, home, false)];
}

export function predictSeason(
  games: MatchData[],
  fixture: MatchData,
  rating: { homeGoals: number; awayGoals: number },
  model: SeasonModel,
) {
  if (seasonYear(fixture.utcDate) <= model.trainedThrough) return null;
  const inputs = design(games, fixture, rating, model.seasons);
  if (!inputs) return null;
  const [homeGoals, awayGoals] = inputs.map((x) =>
    Math.max(
      0.1,
      Math.min(5, Math.exp(x.reduce((s, v, i) => s + v * model.weights[i], 0))),
    ),
  );
  if (!Number.isFinite(homeGoals + awayGoals)) return null;
  // Adapt to the current league scoring level, with a 60-game prior.
  const goals = games.reduce(
    (sum, m) => sum + m.score!.fullTime!.home! + m.score!.fullTime!.away!,
    0,
  );
  const scale =
    (goals + 60 * model.goalMean) / ((games.length + 60) * model.goalMean);
  return {
    homeGoals: Math.min(5, homeGoals * scale),
    awayGoals: Math.min(5, awayGoals * scale),
  };
}

// Pool the two sets of scoring rates before building the score matrix.
export function adjustedGoals(
  rating: { homeGoals: number; awayGoals: number },
  projection: typeof rating | null,
) {
  if (!projection) return rating;
  return {
    homeGoals: (rating.homeGoals + projection.homeGoals) / 2,
    awayGoals: (rating.awayGoals + projection.awayGoals) / 2,
  };
}
