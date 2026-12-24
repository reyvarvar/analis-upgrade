/**
 * Data structure untuk pertandingan
 */
export interface MatchData {
  id: number;
  utcDate: string;
  status: 'SCHEDULED' | 'TIMED' | 'LIVE' | 'IN_PLAY' | 'PAUSED' | 'FINISHED' | 'POSTPONED' | 'CANCELLED' | 'SUSPENDED';
  venue?: string;
  matchday?: number;
  stage?: string;
  group?: string;
  lastUpdated?: string;
  competition?: {
    id?: number;
    name?: string;
    code?: string;
    emblem?: string;
  };
  homeTeam: TeamInfo;
  awayTeam: TeamInfo;
  score?: {
    winner?: 'HOME' | 'AWAY' | 'DRAW';
    duration?: 'REGULAR' | 'EXTRA_TIME' | 'PENALTY_SHOOTOUT';
    fullTime?: { home: number | null; away: number | null };
    halfTime?: { home: number | null; away: number | null };
    extraTime?: { home: number | null; away: number | null };
    penalties?: { home: number | null; away: number | null };
  };
  odds?: MarketOdds;
  analysis?: PoissonAnalysis;
}

export interface TeamInfo {
  id: number;
  name: string;
  shortName?: string;
  tla?: string;
  crest?: string;
  venue?: string;
}

/**
 * Odds dari bookmaker
 */
export interface MarketOdds {
  matchId: string;
  bookmaker: string;
  h2h?: {
    home: number;
    draw: number;
    away: number;
  };
  totals?: {
    over: number;
    under: number;
    line: number; // e.g., 2.5
  };
  spreads?: {
    home: { handicap: number; odds: number };
    away: { handicap: number; odds: number };
  };
  btts?: {
    yes: number;
    no: number;
  };
}

export interface LikelyScore {
  score: string;
  homeGoals: number;
  awayGoals: number;
  probability: number;
  outcome?: string;
}
/**
 * Hasil analisis Poisson (distribusi)
 */
export interface PoissonAnalysis {
  homeXg: number;
  awayXg: number;

  // Probabilitas 1X2
  probabilities: {
    homeWin: number;
    draw: number;
    awayWin: number;
  };

  // Probabilitas total goals
  overUnder: {
    over05: number;
    over15: number;
    over25: number;
    over35: number;
  };

  // Probabilitas BTTS (Both Teams To Score)
  btts: {
    yes: number;
    no: number;
  };

  // Skor yang paling mungkin
  likelyScores: Array<{
    score: string; // e.g., "2-1"
    homeGoals: number;
    awayGoals: number;
    probability: number;
  }>;

  // Expected goals
  expectedGoals: {
    home: number;
    away: number;
  };
}

/**
 * Target parlay terbaik dengan value
 */
export interface TargetPick {
  market: 'homeWin' | 'draw' | 'awayWin' | 'over' | 'under' | 'btts-yes' | 'btts-no' | 'correct-score';
  marketDisplay: string;
  odds: number;
  probability: number;
  edge: number; // lower model probability minus break-even, percentage points
  baselineProbability: number;
  evPercent: number;
}

/**
 * Statistik pemain untuk player props
 */
export interface PlayerProp {
  playerId: number;
  playerName: string;
  teamId: number;
  teamName: string;

  // Goals dan assists
  goals: number;
  assists: number;

  // Shots
  shots: number;
  shotsOnTarget: number;

  // Passing
  passes: number;
  keyPasses: number;

  // Defense
  tackles: number;
  interceptions: number;

  // Discipline
  yellowCards: number;
  redCards: number;

  // Overall rating
  rating: number;
}

/**
 * Data format untuk parlay slip
 */
export interface ParlaySlipData {
  matchId: string;
  homeTeam: string;
  awayTeam: string;
  picks: TargetPick[];
  totalOdds: number;
  stake: number;
  potentialPayout: number;
}