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

