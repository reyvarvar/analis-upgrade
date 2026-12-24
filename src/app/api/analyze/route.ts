import { previousSeasonSample } from '@/lib/previousSeason';
import fallback from '@/lib/math/plFallback.json';
import { predictSeason, adjustedGoals, seasonYear } from '@/lib/math/seasonModel';
import fit from '@/lib/math/pl.json';
import { reference } from '@/lib/math/market';
import { ratedGoals, finalRatings } from '@/lib/math/ratings';
import { getMatches, getPreviousSeason, leagues, upcoming } from '@/lib/api/footballData';
import {
  getOddsForLeague,
  parseOddsData,
  findMatchingOdds,
  LEAGUE_TO_ODDS_SPORT,
} from '@/lib/api/oddsApi';
import { history, estimate } from '@/lib/math/form';
import { runPoissonModel } from '@/lib/math/poisson';
import type { TeamInfo } from '@/types/match';

const fail = (error: string, status: number) =>
  Response.json({ error }, { status });
const names = (team: TeamInfo) => [team.name, team.shortName || ''];

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const code = body?.leagueCode ?? body?.league;
  const id = Number(body?.matchId);
  if (!leagues.includes(code) || !Number.isSafeInteger(id) || id <= 0)
    return fail('ID laga atau kode liga tidak valid.', 400);
  const data = await getMatches(code);
  if (!data)
    return fail(
      'Data liga belum tersedia. Periksa kuota atau akses Football-Data.',
      503,
    );
  const match = data.matches.find((m) => m.id === id);
  if (!match || !upcoming(match))
    return fail('Laga belum tersedia atau sudah dimulai.', 422);
  const prior = history(data.matches, match);
  const sample = estimate(prior, match);
  if (!sample)
    return fail(
      'Belum cukup data musim ini. Minimal 5 laga valid per tim dan statistik gol liga diperlukan.',
      422,
    );
  const carry = ['PL', 'PD', 'SA', 'BL1', 'FL1'].includes(code);
  const season = carry
    ? previousSeasonSample(
        history(await getPreviousSeason(code, seasonYear(match.utcDate)), match),
        ['BL1', 'FL1'].includes(code) ? 18 : 20,
      )
    : null;
  const previous = season?.enough ? finalRatings(season.games) : null;
  const ratingFallback = Boolean(season && !previous);
  const ratingSource = !season
    ? 'Rating musim berjalan'
    : previous
      ? 'Termasuk musim lalu (' + season.games.length + '/' + season.expected + ' laga)'
      : 'Rating cadangan · Data musim lalu tidak tersedia atau belum cukup merata. Elo hanya memakai musim berjalan.';
  const rated = ratedGoals(prior, match, undefined, undefined, previous);
  const projection =
    code === 'PL' ? predictSeason(prior, match, rated, previous ? fit : fallback) : null;
  const active = adjustedGoals(rated, projection);
  const poisson = runPoissonModel(active.homeGoals, active.awayGoals);
  const raw = projection
    ? runPoissonModel(rated.homeGoals, rated.awayGoals)
    : null;
  let odds = null;
  try {
    const list = await getOddsForLeague(LEAGUE_TO_ODDS_SPORT[code]);
    const row =
      Array.isArray(list) &&
      findMatchingOdds(
        list,
        names(match.homeTeam),
        names(match.awayTeam),
        match.utcDate,
      );
    if (row) odds = parseOddsData(row);
  } catch {
    /* Optional market data must not prevent a statistical analysis. */
  }
  const markets = odds?.markets;
  const baseline = runPoissonModel(sample.homeGoals, sample.awayGoals);
  const quotes = {
    ...markets?.h2h,
    over25: markets?.totals?.over,
    under25: markets?.totals?.under,
  };
  return Response.json({
    match: {
      matchId: id,
      kickoff: match.utcDate,
      leagueCode: code,
      homeTeam: match.homeTeam.name,
      awayTeam: match.awayTeam.name,
    },
    analysis: {
      modelVersion: projection ? (previous ? 'pl-poisson-v3' : 'pl-poisson-v2') : previous ? 'elo-v2-prior' : 'elo-v2',
      priorMatches: prior.length,
      raw: raw
        ? { probabilities: raw.probabilities, over25: raw.overUnder.over25 }
        : null,
      dataSource:
        'Football-Data · ' +
        code +
        (projection ? ' · Elo + regresi Poisson' : ' · Elo + Poisson') +
        ' · ' + ratingSource,
      ratingFallback,
      oddsSource: odds ? odds.bookmaker + ' (UK)' : 'Odds tidak tersedia',
      form: { home: sample.home, away: sample.away },
      expectedGoals: poisson.expectedGoals,
      poisson,
      odds,
      reference: reference(poisson, quotes),
      baseline: {
        probabilities: baseline.probabilities,
        over25: baseline.overUnder.over25,
      },
    },
  });
}
