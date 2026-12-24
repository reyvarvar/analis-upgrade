'use client';

import { ApiSetup } from '@/components/layout/ApiSetup';
import { Journal } from '@/components/match/Journal';
import { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { MatchCard } from '@/components/match/MatchCard';
import { Search, SlidersHorizontal, Flame, Sparkles, Compass } from 'lucide-react';
import type { MatchData } from '@/types/match';

const LEAGUES = [
  { code: 'ALL', name: '7 Hari · Semua Liga' },
  { code: 'SA', name: 'Serie A' },
  { code: 'PL', name: 'Premier League' },
  { code: 'PD', name: 'La Liga' },
  { code: 'BL1', name: 'Bundesliga' },
  { code: 'FL1', name: 'Ligue 1' },
  { code: 'CL', name: 'Champions League' },
  { code: 'PPL', name: 'Primeira Liga' },
];

export default function Home() {
  const [matches, setMatches] = useState<MatchData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedLeague, setSelectedLeague] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMatchId, setSelectedMatchId] = useState<number | 'ALL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'SCHEDULED' | 'TIMED'>('ALL');

  useEffect(() => {
    fetchMatches();
    setSelectedMatchId('ALL');
  }, [selectedLeague]);

  async function fetchMatches() {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/matches?league=${selectedLeague}`);
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error || 'Gagal mengambil data pertandingan');
      }

      const data = await response.json();
      setMatches(data.matches || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error tidak diketahui');
      setMatches([]);
    } finally {
      setLoading(false);
    }
  }

  const filteredMatches = useMemo(() => {
    return matches.filter((m) => {
      const query = searchQuery.trim().toLowerCase();
      const home = m.homeTeam.name.toLowerCase();
      const away = m.awayTeam.name.toLowerCase();
      const comp = ((m as any).competition?.name || '').toLowerCase();
      const matchQuery = !query || home.includes(query) || away.includes(query) || comp.includes(query);
      const matchStatus = statusFilter === 'ALL' || m.status === statusFilter;
      return matchQuery && matchStatus;
    });
  }, [matches, searchQuery, statusFilter]);

  const visibleMatches = useMemo(() => {
    if (selectedMatchId === 'ALL') return filteredMatches;
    return filteredMatches.filter((m) => m.id === selectedMatchId);
  }, [filteredMatches, selectedMatchId]);

  const spotlightMatches = useMemo(() => filteredMatches.slice(0, 4), [filteredMatches]);

  const todayLabel = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).toUpperCase();

  return (
    <div className="min-h-screen bg-[#0D0E12] text-zinc-100 font-sans tracking-wide">
      {/* Top Navbar ala The Props Network */}
      <header className="bg-[#12141A] border-b border-[#22252F] sticky top-0 z-50">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between gap-3">
          <div className="flex items-center gap-4 lg:gap-8 min-w-0">
            <Link href="/" className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#E8354A] flex items-center justify-center shadow-md flex-shrink-0">
                <span className="text-white font-black text-sm sm:text-base tracking-tighter">PA</span>
              </div>
              <span className="text-sm sm:text-lg font-black tracking-wider sm:tracking-widest text-white uppercase font-mono truncate">
                PARLAY ANALYTICS
              </span>
            </Link>

            <nav className="hidden md:flex items-center gap-2.5">
              <Link
                href="/"
                className="inline-flex items-center gap-2.5 px-5 py-2.5 rounded-xl bg-[#1E212B] border border-[#2D3140] text-base font-bold text-white shadow-sm"
              >
                <Compass className="w-5 h-5 text-[#E8354A]" />
                Match Finder
              </Link>
              <Link
                href="/scanner"
                className="inline-flex items-center gap-2.5 px-5 py-2.5 rounded-xl text-base font-semibold text-zinc-400 hover:text-white hover:bg-[#191C24] transition-colors"
              >
                <Flame className="w-5 h-5 text-[#E8354A]" />
                Value Bet Scanner
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/scanner"
              className="md:hidden inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#E8354A] text-white text-sm font-bold"
            >
              <Flame className="w-4 h-4" />
              Scanner
            </Link>
            <div className="hidden sm:flex items-center gap-2.5 text-sm font-bold text-zinc-300 bg-[#181A22] px-4 py-2.5 rounded-xl border border-[#252834]">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
              Poisson Live Feed
            </div>
            <ApiSetup />
          </div>
        </div>
      </header>

      {/* Sub-header Title + League Switcher + Search */}
      <div className="bg-[#111319] border-b border-[#22252F]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-baseline gap-3 sm:gap-4 flex-wrap">
              <h1 className="text-2xl sm:text-3xl md:text-4xl font-black tracking-tight text-white uppercase font-mono">
                MATCH FINDER
              </h1>
              <span className="inline-flex items-center gap-2 text-sm font-bold text-zinc-400">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                {todayLabel} &bull; {filteredMatches.length} GAMES
              </span>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              {/* League Segmented Control */}
              <div className="flex items-center gap-1.5 bg-[#181A22] p-1.5 rounded-2xl border border-[#252834] overflow-x-auto no-scrollbar">
                {LEAGUES.map((league) => (
                  <button
                    key={league.code}
                    onClick={() => setSelectedLeague(league.code)}
                    className={`px-4 py-2.5 rounded-xl text-sm font-bold whitespace-nowrap transition-all ${
                      selectedLeague === league.code
                        ? 'bg-[#E8354A] text-white shadow-md'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {league.name}
                  </button>
                ))}
              </div>

              {/* Search Box */}
              <div className="relative w-full sm:w-80">
                <Search className="w-5 h-5 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Cari tim atau liga..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-[#181A22] border border-[#252834] rounded-2xl pl-11 pr-4 py-3 text-base text-white placeholder-zinc-400 focus:outline-none focus:border-zinc-400 transition-colors font-medium"
                />
              </div>
            </div>
          </div>

          {/* Filter Pills Bar */}
          <div className="flex items-center justify-between gap-3 sm:gap-4 flex-wrap pt-1">
            <div className="flex items-center gap-1 sm:gap-1.5 bg-[#181A22] p-1 sm:p-1.5 rounded-2xl border border-[#252834] overflow-x-auto max-w-full">
              {(['ALL', 'TIMED', 'SCHEDULED'] as const).map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${
                    statusFilter === st
                      ? 'bg-white text-zinc-950 shadow-sm'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {st === 'ALL' ? 'Semua Status' : st}
                </button>
              ))}
            </div>

            <div className="hidden sm:flex items-center gap-2 text-sm font-semibold text-zinc-400">
              <SlidersHorizontal className="w-4 h-4" />
              <span>Pilih laga di kiri untuk fokus, atau langsung analisis di bawah</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main 2-Column Clean Workspace (Parlay builder block removed) */}
      <main className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8">
        <Journal />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* LEFT SIDEBAR: Games List (span 4) */}
          <aside className="lg:col-span-4 space-y-3 lg:sticky lg:top-24">
            <div className="flex items-center justify-between px-1">
              <span className="text-sm sm:text-base font-black text-white uppercase tracking-wider">Jadwal Pertandingan</span>
              <span className="text-xs sm:text-sm font-bold text-zinc-400 font-mono">
                {filteredMatches.length} LAGA
              </span>
            </div>

            <button
              onClick={() => setSelectedMatchId('ALL')}
              className={`w-full py-2.5 sm:py-3 px-4 rounded-2xl text-sm font-extrabold transition-all border ${
                selectedMatchId === 'ALL'
                  ? 'bg-white text-zinc-950 border-white shadow-lg'
                  : 'bg-[#14161C] text-zinc-300 border-[#242731] hover:border-zinc-500'
              }`}
            >
              Semua Pertandingan ({filteredMatches.length})
            </button>

            <div className="flex lg:flex-col gap-2.5 sm:gap-3 overflow-x-auto lg:overflow-x-visible lg:max-h-[72vh] lg:overflow-y-auto pb-2 lg:pb-0 lg:pr-1 snap-x lg:snap-none">
              {filteredMatches.slice(0, 30).map((m) => {
                const isSelected = selectedMatchId === m.id;
                const d = new Date(m.utcDate);
                const timeStr = d.toLocaleTimeString('id-ID', {
                  hour: '2-digit',
                  minute: '2-digit',
                });
                const dayStr = d.toLocaleDateString('id-ID', {
                  day: 'numeric',
                  month: 'short',
                });
                return (
                  <button
                    key={m.id}
                    onClick={() => setSelectedMatchId(isSelected ? 'ALL' : m.id)}
                    className={`flex-shrink-0 w-[250px] sm:w-[280px] lg:w-full snap-start text-left rounded-2xl p-3.5 sm:p-4 border transition-all ${
                      isSelected
                        ? 'bg-[#1C1F2A] border-[#E8354A] shadow-md shadow-rose-950/20'
                        : 'bg-[#14161C] border-[#242731] hover:border-[#3A3E4E]'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-base font-bold text-white truncate">
                          {m.homeTeam.shortName || m.homeTeam.name}
                        </span>
                        <span className="text-xs font-mono text-zinc-500 font-bold">HOME</span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-base font-bold text-zinc-300 truncate">
                          {m.awayTeam.shortName || m.awayTeam.name}
                        </span>
                        <span className="text-xs font-mono text-zinc-500 font-bold">AWAY</span>
                      </div>
                    </div>
                    <div className="mt-3 pt-2.5 border-t border-[#22252F] flex items-center justify-between text-sm text-zinc-400 font-medium">
                      <span>
                        {dayStr}, {timeStr}
                      </span>
                      <span className="text-zinc-200 font-bold uppercase tracking-wide">
                        {(m as any).competition?.code || selectedLeague}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* CENTER/RIGHT: Main Match Cards Feed (span 8) */}
          <section className="lg:col-span-8 space-y-6">
            {/* Spotlight Banner */}
            {!loading && !error && spotlightMatches.length > 0 && selectedMatchId === 'ALL' && (
              <div className="bg-[#14161C] border border-[#242731] rounded-3xl p-6 shadow-lg">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2.5">
                    <Sparkles className="w-5 h-5 text-[#E8354A]" />
                    <h2 className="text-base font-black uppercase tracking-wider text-white">
                      Featured Matches
                    </h2>
                  </div>
                  <Link
                    href="/scanner"
                    className="text-sm font-bold text-[#F05265] hover:underline"
                  >
                    Scan Edge &gt; 5% &rarr;
                  </Link>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {spotlightMatches.map((m) => (
                    <button
                      key={m.id}
                      onClick={() => setSelectedMatchId(m.id)}
                      className="text-left bg-[#191C24] hover:bg-[#20242F] border border-[#262934] rounded-2xl p-4 transition-all flex items-center justify-between gap-3 group"
                    >
                      <div className="min-w-0">
                        <p className="text-base font-bold text-white truncate group-hover:text-rose-400 transition-colors">
                          {m.homeTeam.shortName || m.homeTeam.name} vs{' '}
                          {m.awayTeam.shortName || m.awayTeam.name}
                        </p>
                        <p className="text-sm text-zinc-400 font-medium mt-1">
                          {(m as any).competition?.name || selectedLeague}
                        </p>
                      </div>
                      <span className="text-sm font-extrabold text-[#F05265] bg-[#E8354A]/10 border border-[#E8354A]/30 px-3.5 py-2 rounded-xl flex-shrink-0">
                        Analisis
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Match Cards List */}
            {loading ? (
              <div className="bg-[#14161C] rounded-3xl p-16 border border-[#242731] text-center shadow-lg">
                <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#E8354A] mx-auto" />
                <p className="text-zinc-300 text-base font-semibold mt-5">Memuat jadwal pertandingan...</p>
              </div>
            ) : error ? (
              <div className="bg-rose-950/30 border border-rose-800/60 rounded-3xl p-8 text-center shadow-lg">
                <p className="text-rose-300 text-sm font-semibold">{error}</p>
              </div>
            ) : visibleMatches.length === 0 ? (
              <div className="bg-[#14161C] rounded-3xl p-16 border border-[#242731] text-center shadow-lg">
                <p className="text-zinc-300 text-base font-semibold">
                  Tidak ada jadwal pertandingan ditemukan untuk filter ini.
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                {visibleMatches.map((match) => (
                  <MatchCard
                    key={match.id}
                    match={match}
                    leagueCode={(match as any).competition?.code || selectedLeague}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}