'use client';

import { useEffect, useState } from 'react';
import type { MatchData } from '@/types/match';

interface H2HMatch {
  id: number;
  utcDate: string;
  homeTeam: { id: number; name: string; shortName?: string };
  awayTeam: { id: number; name: string; shortName?: string };
  score: {
    fullTime: { home: number | null; away: number | null };
  };
  status: string;
}

interface H2HTabProps {
  match: MatchData;
}

export function H2HTab({ match }: H2HTabProps) {
  const [h2hMatches, setH2hMatches] = useState<H2HMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<{ homeWins: number; draws: number; awayWins: number }>({
    homeWins: 0,
    draws: 0,
    awayWins: 0,
  });

  useEffect(() => {
    fetchH2H();
  }, [match.id]);

  async function fetchH2H() {
    setLoading(true);
    try {
      const homeTeamId = match.homeTeam.id;
      const res = await fetch(`/api/h2h?league=${match.competition?.code}&matchId=${match.id}`);

      if (!res.ok) {
        setH2hMatches([]);
        setLoading(false);
        return;
      }

      const data = await res.json();
      const recent: H2HMatch[] = data.matches || [];
      setH2hMatches(recent);

      // Hitung statistik
      let hw = 0,
        d = 0,
        aw = 0;
      recent.forEach((m: H2HMatch) => {
        const isHomeTeam = m.homeTeam.id === homeTeamId;
        const homeGoals = m.score.fullTime.home ?? 0;
        const awayGoals = m.score.fullTime.away ?? 0;

        if (isHomeTeam) {
          if (homeGoals > awayGoals) hw++;
          else if (homeGoals === awayGoals) d++;
          else aw++;
        } else {
          if (awayGoals > homeGoals) hw++;
          else if (homeGoals === awayGoals) d++;
          else aw++;
        }
      });

      setStats({ homeWins: hw, draws: d, awayWins: aw });
    } catch (error) {
      console.error('H2H fetch error:', error);
      setH2hMatches([]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Stats Summary */}
      <div className="bg-slate-900 rounded-lg p-4">
        <h3 className="text-sm font-semibold text-slate-300 mb-3">
          Pertemuan di kompetisi musim ini
        </h3>
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="bg-slate-800 rounded p-3">
            <p className="text-xs text-emerald-400 font-bold uppercase">Menang</p>
            <p className="text-2xl font-bold text-white">{stats.homeWins}</p>
          </div>
          <div className="bg-slate-800 rounded p-3">
            <p className="text-xs text-slate-400 font-bold uppercase">Seri</p>
            <p className="text-2xl font-bold text-white">{stats.draws}</p>
          </div>
          <div className="bg-slate-800 rounded p-3">
            <p className="text-xs text-red-400 font-bold uppercase">Kalah</p>
            <p className="text-2xl font-bold text-white">{stats.awayWins}</p>
          </div>
        </div>
      </div>

      {/* Matches List */}
      {loading ? (
        <div className="text-center py-8">
          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-500 mx-auto"></div>
          <p className="text-xs text-slate-400 mt-3">Memuat riwayat...</p>
        </div>
      ) : h2hMatches.length === 0 ? (
        <div className="text-center py-8 bg-slate-900 rounded-lg p-6">
          <p className="text-sm text-amber-400 font-semibold mb-2">
            Belum ada riwayat yang tersedia
          </p>
          <p className="text-xs text-slate-400">
            Hanya hasil kompetisi musim ini yang digunakan.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {h2hMatches.map((h2hMatch, idx) => {
            const isHomeTeam = h2hMatch.homeTeam.id === match.homeTeam.id;
            const matchDate = new Date(h2hMatch.utcDate);
            const formattedDate = matchDate.toLocaleDateString('id-ID', {
              day: 'numeric',
              month: 'short',
              year: '2-digit',
            });

            const homeGoals = h2hMatch.score.fullTime.home ?? 0;
            const awayGoals = h2hMatch.score.fullTime.away ?? 0;

            let result = '';
            if (isHomeTeam) {
              if (homeGoals > awayGoals) result = 'W';
              else if (homeGoals === awayGoals) result = 'D';
              else result = 'L';
            } else {
              if (awayGoals > homeGoals) result = 'W';
              else if (homeGoals === awayGoals) result = 'D';
              else result = 'L';
            }

            const resultColor =
              result === 'W'
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                : result === 'D'
                  ? 'bg-slate-500/20 text-slate-300 border-slate-500/30'
                  : 'bg-red-500/20 text-red-300 border-red-500/30';

            return (
              <div
                key={idx}
                className="bg-slate-800 rounded-lg p-3 border border-slate-700 flex items-center justify-between"
              >
                <div className="flex-1">
                  <div className="flex items-center gap-3">
                    <span className={`text-xs font-bold px-2 py-1 rounded border ${resultColor}`}>
                      {result}
                    </span>
                    <div>
                      <p className="text-xs text-slate-400">{formattedDate}</p>
                      <p className="text-sm font-semibold text-white">
                        {h2hMatch.homeTeam.shortName || h2hMatch.homeTeam.name} vs{' '}
                        {h2hMatch.awayTeam.shortName || h2hMatch.awayTeam.name}
                      </p>
                    </div>
                  </div>
                </div>
                <div className="text-center">
                  <p className="text-lg font-bold text-white">
                    {homeGoals}-{awayGoals}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}