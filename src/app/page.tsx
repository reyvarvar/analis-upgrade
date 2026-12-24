'use client';

import { useEffect, useMemo, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import { ApiSetup } from '@/components/layout/ApiSetup';
import { Journal } from '@/components/match/Journal';
import { MatchCard, type SavedAnalysis } from '@/components/match/MatchCard';
import type { MatchData } from '@/types/match';

const LEAGUES = [
  { code: 'ALL', name: 'Semua, 7 hari' },
  { code: 'PL', name: 'Premier League' },
  { code: 'PD', name: 'La Liga' },
  { code: 'SA', name: 'Serie A' },
  { code: 'BL1', name: 'Bundesliga' },
  { code: 'FL1', name: 'Ligue 1' },
  { code: 'CL', name: 'Champions League' },
  { code: 'PPL', name: 'Primeira Liga' },
];

const dayOf = (m: MatchData) =>
  new Date(m.utcDate).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' });
const timeOf = (m: MatchData) =>
  new Date(m.utcDate).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

export default function Home() {
  const [matches, setMatches] = useState<MatchData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [league, setLeague] = useState('ALL');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [saved,setSaved] = useState<Record<number,SavedAnalysis>>({});
  const [expanded,setExpanded] = useState(false);
  const [reload, setReload] = useState(0);

  function reset() {
    setLoading(true);
    setError(null);
    setMatches([]);
    setSelectedId(null);
  }
  useEffect(() => {
    // Batalkan respons liga lama agar tidak menimpa pilihan baru.
    const control = new AbortController();
    fetch('/api/matches?league=' + league, { signal: control.signal })
      .then(async (response) => {
        const body = await response.json().catch(() => null);
        if (control.signal.aborted) return;
        if (!response.ok) throw new Error(body?.error || 'Gagal mengambil jadwal.');
        setMatches(body?.matches || []);
        setLoading(false);
      })
      .catch((e) => {
        if (control.signal.aborted) return;
        setError(e instanceof Error ? e.message : 'Gagal mengambil jadwal.');
        setLoading(false);
      });
    return () => control.abort();
  }, [league, reload]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return matches.filter((m) =>
      [m.homeTeam.name, m.homeTeam.shortName, m.awayTeam.name, m.awayTeam.shortName, m.competition?.name].some(
        (name) => !q || name?.toLowerCase().includes(q),
      ),
    );
  }, [matches, query]);
  const days = useMemo(() => {
    const groups = new Map<string, MatchData[]>();
    for (const m of filtered) groups.set(dayOf(m), [...(groups.get(dayOf(m)) ?? []), m]);
    return [...groups];
  }, [filtered]);
  const selected = filtered.find((m) => m.id === selectedId) ?? filtered[0];

  function choose(id: number) {
    setSelectedId(id);
    setExpanded(false);
    if (window.matchMedia('(max-width: 1023px)').matches)
      requestAnimationFrame(() => document.getElementById('laga')?.focus());
  }

  return (
    <div className="min-h-screen bg-[#0D0E12] text-zinc-100">
      <header className="border-b border-[#22252F] bg-[#12141A]">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-[#E8354A] text-sm font-black text-white" aria-hidden>
              PA
            </span>
            <h1 className="truncate text-lg font-bold text-white">Parlay Analytics</h1>
          </div>
          <ApiSetup />
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-7">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row">
          <label className="sm:w-56">
            <span className="sr-only">Pilih liga</span>
            <select
              value={league}
              onChange={(e) => {reset(); setLeague(e.target.value);}}
              className="h-12 w-full rounded-xl border border-[#2A2D38] bg-[#181A22] px-3 text-base text-white"
            >
              {LEAGUES.map((l) => (
                <option key={l.code} value={l.code}>{l.name}</option>
              ))}
            </select>
          </label>
          <label className="relative flex-1">
            <span className="sr-only">Cari tim atau liga</span>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-zinc-400" aria-hidden />
            <input
              type="search"
              placeholder="Cari tim atau liga"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="h-12 w-full rounded-xl border border-[#2A2D38] bg-[#181A22] pl-11 pr-4 text-base text-white placeholder-zinc-400"
            />
          </label>
        </div>

        {loading ? (
          <div role="status" className="grid gap-6 lg:grid-cols-[340px_1fr]">
            <span className="sr-only">Memuat jadwal</span>
            <div className="h-72 animate-pulse rounded-2xl bg-[#14161C]" />
            <div className="hidden h-72 animate-pulse rounded-2xl bg-[#14161C] lg:block" />
          </div>
        ) : error ? (
          <div role="alert" className="rounded-2xl border border-rose-900 bg-rose-950/40 p-6">
            <p className="text-rose-100">{error}</p>
            <button
              type="button"
              onClick={() => {reset(); setReload((n) => n + 1);}}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-zinc-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-zinc-700"
            >
              <RefreshCw className="h-4 w-4" aria-hidden /> Muat ulang
            </button>
          </div>
        ) : !selected ? (
          <p className="rounded-2xl bg-[#14161C] p-8 text-center text-zinc-300">
            {query ? 'Tidak ada laga yang cocok dengan pencarian ini.' : 'Belum ada jadwal untuk liga ini.'}
          </p>
        ) : (
          <div className="grid items-start gap-6 lg:grid-cols-[340px_1fr]">
            <button type="button" aria-expanded={expanded} aria-controls="jadwal"
              className="flex min-w-0 items-center justify-between gap-2 rounded-xl bg-[#1C1F27] p-3 text-sm lg:hidden"
              onClick={()=>setExpanded(!expanded)}>
              <span className="truncate">{selected.homeTeam.name} – {selected.awayTeam.name}</span>
              <strong className="shrink-0 text-rose-300">{expanded?'Tutup':'Ganti laga'}</strong>
            </button>
            <nav id="jadwal"
              aria-label="Jadwal pertandingan"
              className={(expanded?'block ':'hidden lg:block ')+'max-h-[45vh] overflow-y-auto rounded-2xl border border-[#2A2D38] bg-[#14161C] lg:sticky lg:top-5 lg:max-h-[calc(100vh-40px)]'}
            >
              {days.map(([day, list]) => (
                <div key={day}>
                  <h2 className="sticky top-0 bg-[#1C1F27] px-4 py-2 text-xs font-semibold text-zinc-300">{day}</h2>
                  {list.map((m) => {
                    const active = m.id === selected.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        aria-current={active ? 'true' : undefined}
                        onClick={() => choose(m.id)}
                        className={
                          'grid w-full grid-cols-[52px_1fr] items-center gap-2 border-b border-[#22252F] px-4 py-3 text-left transition-colors ' +
                          (active ? 'bg-[#E8354A]/15' : 'hover:bg-[#1A1D25]')
                        }
                      >
                        <span className="text-sm tabular-nums text-zinc-400">{timeOf(m)}</span>
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold text-white">{m.homeTeam.shortName || m.homeTeam.name}</span>
                          <span className="block truncate text-sm font-semibold text-white">{m.awayTeam.shortName || m.awayTeam.name}</span>
                          {saved[m.id] && <span className="text-xs text-emerald-300">Sudah dianalisis</span>}
                          {league === 'ALL'  && (
                            <span className="mt-0.5 block truncate text-xs text-zinc-400">{m.competition?.name || m.competition?.code}</span>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </nav>
            <section id="laga" tabIndex={-1} aria-label="Laga terpilih" className="min-w-0 scroll-mt-4">
              <MatchCard key={selected.id} match={selected} saved={saved[selected.id]}
                onSave={value=>setSaved(old=>({...old,[selected.id]:value}))} leagueCode={selected.competition?.code || league} />
            </section>
          </div>
        )}

        <div className="mt-8">
          <Journal />
        </div>
      </main>
    </div>
  );
}
