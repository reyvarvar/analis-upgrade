'use client';

import { Loader2, RefreshCw, Sparkles } from 'lucide-react';

export interface PremiumResult {
  report: {
    ringkasan: string;
    alasan: string[];
    pasar: string;
    risiko: string[];
    dicek: string[];
  };
  estimate: { offPeakUSD: number; peakUSD: number } | null;
  cached: boolean;
  created: number;
  used: number;
  limit: number;
}
export interface PremiumStatus {
  enabled: boolean;
  hidden?: boolean;
  reason: string | null;
  used: number;
  limit: number;
}

function List({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <div>
      <h5 className="text-sm font-semibold text-white">{title}</h5>
      <ul className="mt-1.5 list-disc space-y-1.5 pl-5 text-zinc-300 marker:text-violet-400">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

export function PremiumPanel({
  result,
  status,
  loading,
  error,
  onRun,
}: {
  result: PremiumResult | null;
  status: PremiumStatus | null;
  loading: boolean;
  error: string | null;
  onRun: () => void;
}) {
  if (!status || status.hidden) return null;
  const disabled = loading || !status?.enabled;
  return (
    <section
      aria-live="polite"
      aria-busy={loading}
      className="rounded-2xl border border-violet-500/40 bg-violet-500/[0.07] p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h4 className="flex items-center gap-2 text-base font-bold text-white">
          <Sparkles className="h-5 w-5 text-violet-300" aria-hidden />
          Analisis DeepSeek
        </h4>
        {status?.enabled && (
          <span className="text-xs tabular-nums text-zinc-400">
            Bulan ini {result?.used ?? status.used} dari {status.limit}
          </span>
        )}
      </div>

      {loading ? (
        <p className="mt-4 flex items-center gap-2 text-sm text-violet-200">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          DeepSeek sedang membaca angka laga ini…
        </p>
      ) : result ? (
        <div className="mt-4 space-y-4 text-[15px] leading-relaxed">
          <p className="text-zinc-100">{result.report.ringkasan}</p>
          <List title="Kenapa begitu" items={result.report.alasan} />
          {result.report.pasar && (
            <div>
              <h5 className="text-sm font-semibold text-white">Dibanding pasar</h5>
              <p className="mt-1.5 text-zinc-300">{result.report.pasar}</p>
            </div>
          )}
          <List title="Risiko" items={result.report.risiko} />
          <List title="Cek sebelum kickoff" items={result.report.dicek} />
          <p className="border-t border-violet-500/20 pt-3 text-xs text-zinc-400">
            {result.cached
              ? 'Hasil tersimpan, tanpa biaya baru.'
              : result.estimate
                ? 'Perkiraan biaya maksimal $' + result.estimate.peakUSD.toFixed(5) + '.'
                : 'Biaya tidak dilaporkan.'}{' '}
            AI hanya menjelaskan angka model dan tidak tahu berita terbaru.
          </p>
        </div>
      ) : (
        <>
          <p className="mt-2 text-sm text-zinc-300">
            {status && !status.enabled
              ? 'Belum aktif. ' + status.reason
              : 'Penjelasan lengkap: alasan, perbandingan dengan pasar, risiko, dan hal yang perlu dicek.'}
          </p>
          {status && !status.enabled && (
            <p className="mt-1 text-xs text-zinc-400">Setelah mengubah .env.local, restart server.</p>
          )}
        </>
      )}

      {error && !loading && (
        <p role="alert" className="mt-3 rounded-lg bg-rose-950/60 px-3 py-2 text-sm text-rose-200">
          {error}
        </p>
      )}

      {!result && !loading && (
        <button
          type="button"
          onClick={onRun}
          disabled={disabled}
          className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-violet-500 disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-400 sm:w-auto"
        >
          {error ? <RefreshCw className="h-4 w-4" aria-hidden /> : <Sparkles className="h-4 w-4" aria-hidden />}
          {error ? 'Coba lagi' : 'Jalankan analisis DeepSeek'}
        </button>
      )}
    </section>
  );
}
