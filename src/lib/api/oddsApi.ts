import { requestData } from './provider';
const BASE_URL = 'https://api.the-odds-api.com/v4';
const API_KEY = process.env.ODDS_API_KEY;

export const LEAGUE_TO_ODDS_SPORT: Record<string, string> = {
  SA: 'soccer_italy_serie_a',
  PL: 'soccer_epl',
  PD: 'soccer_spain_la_liga',
  BL1: 'soccer_germany_bundesliga',
  FL1: 'soccer_france_ligue_one',
  CL: 'soccer_uefa_champs_league',
  EL: 'soccer_uefa_europa_league',
  UECL: 'soccer_uefa_europa_conference_league',
  TSL: 'soccer_turkey_super_lig',
  DED: 'soccer_netherlands_eredivisie',
  PPL: 'soccer_portugal_primeira_liga',
  ELC: 'soccer_efl_champ',
  BSA: 'soccer_brazil_campeonato',
};

interface OddsResponse {
  id: string;
  sport_key: string;
  sport_title: string;
  commence_time: string;
  home_team: string;
  away_team: string;
  bookmakers: Array<{
    key: string;
    title: string;
    last_update: string;
    markets: Array<{
      key: string;
      last_update: string;
      outcomes: Array<{
        name: string;
        price: number;
        point?: number;
      }>;
    }>;
  }>;
}

export async function getOddsForLeague(sport: string) {
  if (!API_KEY || !Object.values(LEAGUE_TO_ODDS_SPORT).includes(sport))
    return null;
  const url =
    BASE_URL +
    '/sports/' +
    sport +
    '/odds/?regions=uk&markets=h2h,totals&oddsFormat=decimal&apiKey=' +
    encodeURIComponent(API_KEY);
  return requestData<OddsResponse[]>('odds', sport, 3600, url);
}

// Kiri: nama hasil normalisasi dari salah satu penyedia. Kanan: nama baku.
const ALIAS: Record<string, string> = {
  brightonandhovealbion: 'brighton',
  brightonhovealbion: 'brighton',
  brightonhove: 'brighton',
  bayernmunchen: 'bayern',
  bayernmunich: 'bayern',
  internazionalemilano: 'inter',
  intermilan: 'inter',
  clubatleticodemadrid: 'atleticomadrid',
  atleti: 'atleticomadrid',
  sportingclubedeportugal: 'sporting',
  sportingcp: 'sporting',
  sportinglisbon: 'sporting',
};

function normalize(name: string) {
  const key = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\b(fc|cf|sc|afc)\b/g, '')
    .replace(/[^a-z0-9]/g, '');
  return ALIAS[key] ?? key;
}
export function findMatchingOdds(
  list: OddsResponse[],
  home: string[],
  away: string[],
  date: string,
) {
  const matches = (names: string[], candidate: string) =>
    !!candidate &&
    names.some(
      (name) => normalize(name) && normalize(name) === normalize(candidate),
    );
  const rows = list.filter(
    (row) =>
      Math.abs(Date.parse(row.commence_time) - Date.parse(date)) <= 3600000 &&
      matches(home, row.home_team) &&
      matches(away, row.away_team),
  );
  return rows.length === 1 ? rows[0] : undefined;
}

export function parseOddsData(odds: OddsResponse) {
  if (!odds.bookmakers || odds.bookmakers.length === 0) {
    return null;
  }

  const bookmaker =
    odds.bookmakers.find((b) => b.key === 'pinnacle' || b.key === 'bet365') ||
    odds.bookmakers[0];

  const result = {
    matchId: odds.id,
    homeTeam: odds.home_team,
    awayTeam: odds.away_team,
    commenceTime: odds.commence_time,
    bookmaker: bookmaker.title,
    updatedAt: {} as { h2h?:string; totals?:string },
    markets: {
      h2h: null as { home: number; draw: number; away: number } | null,
      totals: null as { over: number; under: number; line: number } | null,
      btts: null as { yes: number; no: number } | null,
    },
  };

  function fresh(market: { last_update: string }) {
    const age =
      Date.now() - Date.parse(market.last_update || bookmaker.last_update);
    return age >= -60000 && age <= 90 * 60000;
  }
  const h2hMarket = bookmaker.markets.find((m) => m.key === 'h2h' && fresh(m));
  if (h2hMarket) {
    const home = h2hMarket.outcomes.find((o) => o.name === odds.home_team);
    const away = h2hMarket.outcomes.find((o) => o.name === odds.away_team);
    const draw = h2hMarket.outcomes.find((o) => o.name === 'Draw');

    if (
      home &&
      away &&
      draw &&
      [home, away, draw].every((o) => Number.isFinite(o.price) && o.price > 1)
    ) {
      result.updatedAt.h2h = h2hMarket.last_update || bookmaker.last_update;
      result.markets.h2h = {
        home: home.price,
        draw: draw.price,
        away: away.price,
      };
    }
  }

  const totalsMarket = bookmaker.markets.find(
    (m) => m.key === 'totals' && fresh(m),
  );
  if (totalsMarket) {
    const over = totalsMarket.outcomes.find(
      (o) => o.name === 'Over' && o.point === 2.5,
    );
    const under = totalsMarket.outcomes.find(
      (o) => o.name === 'Under' && o.point === 2.5,
    );

    if (
      over &&
      under &&
      [over, under].every((o) => Number.isFinite(o.price) && o.price > 1)
    ) {
      result.updatedAt.totals = totalsMarket.last_update || bookmaker.last_update;
      result.markets.totals = {
        over: over.price,
        under: under.price,
        line: 2.5,
      };
    }
  }

  return result.markets.h2h || result.markets.totals ? result : null;
}

export function oddsToImpliedProbability(decimalOdds: number): number {
  return 1 / decimalOdds;
}

export function formatOdds(decimalOdds: number): string {
  return decimalOdds.toFixed(2);
}
