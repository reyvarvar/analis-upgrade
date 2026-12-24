'use client';

import { useEffect, useRef, useState } from 'react';
import { BarChart3, Loader2, Sparkles, X } from 'lucide-react';
import type { MatchData } from '@/types/match';
import { remember } from '@/lib/journal';
import { AnalysisView, type Analysis } from './AnalysisView';
import { H2HTab } from './H2HTab';
import { PremiumPanel, type PremiumResult, type PremiumStatus } from './PremiumPanel';
import { TeamCrest } from './team';

export interface SavedAnalysis {
  analysis: Analysis;
  premium: PremiumResult | null;
}
interface MatchCardProps {
  saved?: SavedAnalysis;
  onSave?: (value:SavedAnalysis)=>void;
  match: MatchData;
  leagueCode?: string;
}

export function MatchCard({ match, saved, onSave, leagueCode = 'SA' }: MatchCardProps) {
  const [analysis, setAnalysis] = useState<Analysis | null>(saved?.analysis ?? null);
  const [premium, setPremium] = useState<PremiumResult | null>(saved?.premium ?? null);
  const [status, setStatus] = useState<PremiumStatus | null>(null);
  const [busy, setBusy] = useState<'free' | 'premium' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [premiumError, setPremiumError] = useState<string | null>(null);
  const [tab, setTab] = useState<'analysis' | 'h2h'>('analysis');
  const result = useRef<HTMLDivElement>(null);
  const pendingFocus = useRef(false);
  useEffect(()=>{
    if (analysis && pendingFocus.current) {
      result.current?.focus();
      pendingFocus.current = false;
    }
  },[analysis,premium]);
  const alive = useRef(true);

  const code = match.competition?.code || leagueCode;
  const home = match.homeTeam.shortName || match.homeTeam.name;
  const away = match.awayTeam.shortName || match.awayTeam.name;

  useEffect(() => {
    alive.current = true;
    fetch('/api/premium')
      .then((r) => r.json())
      .then((s) => alive.current && setStatus(s))
      .catch(() => {
        if (alive.current)
          setStatus({ enabled: false, reason: 'Status DeepSeek tidak bisa dibaca.', used: 0, limit: 0 });
      });
    return () => {
      alive.current = false;
    };
  }, []);

  // Pengunjung di luar localhost hanya melihat analisis gratis.
  const showPremium = status !== null && !status.hidden;

  async function request(path: string) {
    const response = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ matchId: match.id, leagueCode: code }),
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new Error(data?.error || 'Gagal memuat analisis.');
    return data;
  }

  // Angka model tampil dulu, lalu DeepSeek menyusul di panelnya.
  async function runFree() {
    setBusy('free');
    setError(null);
    try {
      const data = await request('/api/analyze');
      remember(data);
      onSave?.({analysis:data.analysis,premium:null});
      pendingFocus.current=true;
      if (!alive.current) return false;
      setAnalysis(data.analysis);
      return true;
    } catch (e) {
      if (alive.current) setError(e instanceof Error ? e.message : 'Gagal memuat analisis.');
      return false;
    } finally {
      if (alive.current) setBusy(null);
    }
  }

  async function runPremium() {
    setPremiumError(null);
    setBusy('premium');
    try {
      const data = await request('/api/premium');
      onSave?.({analysis:data.analysis,premium:data.premium});
      if (!alive.current) return;
      pendingFocus.current=true;
      setTab('analysis');
      setAnalysis(data.analysis);
      setPremium(data.premium);
    } catch (e) {
      if (alive.current) setPremiumError(e instanceof Error ? e.message : 'Analisis DeepSeek gagal.');
    } finally {
      if (alive.current) setBusy(null);
    }
  }

  async function runBoth() {
    if (await runFree()) await runPremium();
  }

  const kickoff = new Date(match.utcDate).toLocaleString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <article className="rounded-2xl border border-[#2A2D38] bg-[#14161C] p-4 sm:p-6">
      <header>
        <p className="text-sm text-zinc-400">
          {match.competition?.name || code} · <time dateTime={match.utcDate}>{kickoff}</time>
        </p>
        <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
          <div className="flex min-w-0 flex-col items-center gap-2 text-center">
            <TeamCrest src={match.homeTeam.crest} name={match.homeTeam.name} />
            <span className="max-w-full [overflow-wrap:anywhere] text-base font-bold text-white sm:text-lg">{home}</span>
            <span className="text-xs text-zinc-400">Kandang</span>
          </div>
          <span className="text-sm font-semibold text-zinc-400">vs</span>
          <div className="flex min-w-0 flex-col items-center gap-2 text-center">
            <TeamCrest src={match.awayTeam.crest} name={match.awayTeam.name} />
            <span className="max-w-full [overflow-wrap:anywhere] text-base font-bold text-white sm:text-lg">{away}</span>
            <span className="text-xs text-zinc-400">Tandang</span>
          </div>
        </div>
      </header>

      {error && (
        <p role="alert" className="mt-5 rounded-xl bg-rose-950/60 px-4 py-3 text-sm text-rose-200">
          {error}
        </p>
      )}

      {!analysis ? (
        <div className="mt-6">
          <div className={'grid gap-3' + (showPremium ? ' sm:grid-cols-2' : '')}>
            <button
              type="button"
              onClick={runFree}
              disabled={busy !== null}
              className="flex items-center justify-center gap-2 rounded-xl border border-zinc-600 px-4 py-3.5 text-sm font-bold text-white transition-colors hover:bg-zinc-800 disabled:opacity-60"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <BarChart3 className="h-4 w-4" aria-hidden />}
              {busy ? 'Menghitung…' : 'Analisis gratis'}
            </button>
            {showPremium && (
            <button
              type="button"
              onClick={runBoth}
              disabled={busy !== null || !status?.enabled}
              className="flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-3.5 text-sm font-bold text-white transition-colors hover:bg-violet-500 disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-400"
            >
              <Sparkles className="h-4 w-4" aria-hidden />
              Analisis DeepSeek
            </button>
            )}
          </div>
          <p className="mt-3 text-xs text-zinc-400">
            {!showPremium
              ? 'Memakai statistik tanpa panggilan AI.'
              : !status.enabled
              ? 'DeepSeek belum aktif. ' + status.reason
              : 'Gratis memakai model statistik. DeepSeek menambahkan penjelasan dan memakai saldo API kamu.'}
          </p>
        </div>
      ) : (
        <div ref={result} tabIndex={-1} aria-label="Hasil analisis" className="mt-6 [overflow-wrap:anywhere]">
          <div className="mb-5 flex items-center justify-between border-b border-[#2A2D38]">
            <div className="flex gap-5">
              {([['analysis', 'Analisis'], ['h2h', 'Pertemuan musim ini']] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={tab === key}
                  onClick={() => setTab(key)}
                  className={
                    '-mb-px border-b-2 py-2.5 text-sm font-semibold ' +
                    (tab === key ? 'border-[#E8354A] text-white' : 'border-transparent text-zinc-400 hover:text-white')
                  }
                >
                  {label}
                </button>
              ))}
            </div>
            <button
              type="button"
              aria-label="Tutup analisis"
              disabled={busy !== null}
              onClick={() => {
                setAnalysis(null);
                setPremium(null);
                setPremiumError(null);
                setTab('analysis');
              }}
              className="rounded-lg p-2 text-zinc-400 hover:bg-zinc-800 hover:text-white disabled:opacity-40"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
          {tab === 'analysis' ? (
            <AnalysisView
              analysis={analysis}
              home={home}
              away={away}
              premium={
                <PremiumPanel
                  result={premium}
                  status={status}
                  loading={busy === 'premium'}
                  error={premiumError}
                  onRun={runPremium}
                />
              }
            />
          ) : (
            <H2HTab match={match} />
          )}
        </div>
      )}
    </article>
  );
}
