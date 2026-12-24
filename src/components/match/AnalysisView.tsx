'use client';

import type { ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import type { PoissonAnalysis, TargetPick } from '@/types/match';

interface Window {
  played: number;
  results: string;
  gf: number;
  ga: number;
}
interface Form {
  last5: Window;
  last10: Window;
}
type Probabilities = PoissonAnalysis['probabilities'];
export interface Analysis {
  modelVersion: string;
  priorMatches: number;
  raw: { probabilities: Probabilities; over25: number } | null;
  dataSource: string;
  oddsSource: string;
  form: { home: Form; away: Form };
  poisson: PoissonAnalysis;
  odds: {
    updatedAt?: {h2h?: string; totals?: string};
    markets: {
      h2h: { home: number; draw: number; away: number } | null;
      totals: { over: number; under: number } | null;
    };
  } | null;
  bestValue: TargetPick[];
  reference: {
    market: number[] | null;
    marketOver: number | null;
    probabilities: Probabilities | null;
    over25: number | null;
  };
  decision: 'candidate' | 'skip' | 'no_market';
  baseline: { probabilities: Probabilities; over25: number };
}

const dec = (v: number, n: number) => v.toFixed(n).replace('.', ',');
const pct = (v?: number | null) => (typeof v === 'number' ? Math.round(v) + '%' : '–');
const price = (v?: number) => (v ? dec(v, 2) : '–');
const HOME = '#38BDF8';
const DRAW = '#71717A';
const AWAY = '#FB923C';

function Details({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="group border-t border-[#2A2D38]">
      <summary className="flex cursor-pointer list-none items-center justify-between py-3.5 text-sm font-semibold text-zinc-200 hover:text-white [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown className="h-4 w-4 text-zinc-400 transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="pb-5 text-sm text-zinc-300">{children}</div>
    </details>
  );
}

function Results({ value }: { value: string }) {
  const style: Record<string, [string, string]> = {
    W: ['M', 'bg-emerald-500/20 text-emerald-300'],
    D: ['S', 'bg-zinc-600/40 text-zinc-200'],
    L: ['K', 'bg-rose-500/20 text-rose-300'],
  };
  return (
    <span className="flex gap-1">
      {value.split('').map((r, i) => (
        <span
          key={i}
          className={'flex h-6 w-6 items-center justify-center rounded text-xs font-bold ' + style[r][1]}
        >
          {style[r][0]}
        </span>
      ))}
    </span>
  );
}

export function AnalysisView({
  analysis: a,
  home,
  away,
  premium,
}: {
  analysis: Analysis;
  home: string;
  away: string;
  premium: ReactNode;
}) {
  const p = a.poisson.probabilities;
  const outcomes = [
    { label: home + ' menang', value: p.homeWin, color: HOME, market: a.reference.market?.[0], odds: a.odds?.markets.h2h?.home },
    { label: 'Seri', value: p.draw, color: DRAW, market: a.reference.market?.[1], odds: a.odds?.markets.h2h?.draw },
    { label: away + ' menang', value: p.awayWin, color: AWAY, market: a.reference.market?.[2], odds: a.odds?.markets.h2h?.away },
  ];
  const sorted = [...outcomes].sort((x, y) => y.value - x.value);
  const gap = sorted[0].value - sorted[1].value;
  const headline =
    gap < 5
      ? 'Model menilai laga ini seimbang'
      : 'Model mengunggulkan ' +
        (sorted[0] === outcomes[0] ? home : sorted[0] === outcomes[2] ? away : 'hasil seri') +
        (gap < 20 ? ' tipis' : '');
  const distance = Math.max(...outcomes.map((o) => (o.market == null ? 0 : Math.abs(o.value - o.market))));
  const goals = [
    { label: 'Total gol 3 atau lebih', value: a.poisson.overUnder.over25 },
    { label: 'Kedua tim mencetak gol', value: a.poisson.btts.yes },
  ];
  const rows: Array<[string, Array<number | null | undefined>]> = [
    ['Model aktif', [p.homeWin, p.draw, p.awayWin, a.poisson.overUnder.over25]],
    ...(a.raw
      ? [['Elo saja', [a.raw.probabilities.homeWin, a.raw.probabilities.draw, a.raw.probabilities.awayWin, a.raw.over25]] as [string, number[]]]
      : []),
    ['Form 10 laga', [a.baseline.probabilities.homeWin, a.baseline.probabilities.draw, a.baseline.probabilities.awayWin, a.baseline.over25]],
    ['Pasar', [...(a.reference.market ?? [null, null, null]), a.reference.marketOver]],
  ];

  return (
    <div className="space-y-5">
      <section>
        <h3 className="text-xl font-bold leading-snug text-white sm:text-2xl">{headline}</h3>
        <p className="mt-1 text-sm text-zinc-400">
          Perkiraan gol {dec(a.poisson.homeXg, 1)} – {dec(a.poisson.awayXg, 1)}
        </p>
        <div className="mt-4 flex h-3 gap-0.5 overflow-hidden rounded-full" aria-hidden>
          {outcomes.map((o) => (
            <div key={o.label} style={{ width: o.value + '%', backgroundColor: o.color }} />
          ))}
        </div>
        <dl className="mt-3 grid grid-cols-3 gap-3">
          {outcomes.map((o) => (
            <div key={o.label} className="min-w-0">
              <dt className="flex items-start gap-1.5 text-xs text-zinc-300 sm:text-sm">
                <span className="mt-1 h-2 w-2 flex-shrink-0 rounded-full" style={{ backgroundColor: o.color }} aria-hidden />
                <span className="min-w-0 break-words">{o.label}</span>
              </dt>
              <dd className="mt-1 text-2xl font-extrabold tabular-nums text-white sm:text-3xl">{pct(o.value)}</dd>
              <dd className="mt-0.5 text-xs tabular-nums text-zinc-400">
                Pasar {pct(o.market)} · Odds {price(o.odds)}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {distance >= 7 && (
        <p className="rounded-xl bg-amber-400/10 px-4 py-3 text-sm text-amber-100">
          Model dan pasar berbeda sampai {Math.round(distance)} poin. Pada uji historis, pasar lebih akurat daripada model ini.
        </p>
      )}
      {!a.odds && (
        <p className="text-sm text-zinc-400">Odds belum tersedia, jadi angka model belum bisa dibandingkan dengan pasar.</p>
      )}

      {premium}

      <section className="space-y-3">
        {goals.map((g) => (
          <div key={g.label}>
            <div className="flex justify-between text-sm">
              <span className="text-zinc-300">{g.label}</span>
              <span className="font-bold tabular-nums text-white">{pct(g.value)}</span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#2A2D38]" aria-hidden>
              <div className="h-full rounded-full bg-zinc-300" style={{ width: g.value + '%' }} />
            </div>
          </div>
        ))}
      </section>

      <div className="border-b border-[#2A2D38]">
        <Details title="Form terakhir">
          <div className="space-y-4">
            {([[home, a.form.home], [away, a.form.away]] as const).map(([name, form]) => (
              <div key={name}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="text-white">{name}</strong>
                  <Results value={form.last5.results} />
                </div>
                <p className="mt-1 text-xs tabular-nums text-zinc-400">
                  {form.last10.played} laga terakhir: {form.last10.gf} gol, {form.last10.ga} kebobolan
                </p>
              </div>
            ))}
            <p className="text-xs text-zinc-400">M menang, S seri, K kalah. Laga terbaru di kiri.</p>
          </div>
        </Details>
        <Details title="Skor paling mungkin">
          <div className="grid grid-cols-3 gap-2">
            {a.poisson.likelyScores.slice(0, 6).map((s) => (
              <div key={s.score} className="rounded-lg bg-[#1C1F27] px-3 py-2 text-center">
                <p className="font-bold tabular-nums text-white">{s.score}</p>
                <p className="text-xs tabular-nums text-zinc-400">{dec(s.probability, 1)}%</p>
              </div>
            ))}
          </div>
        </Details>
        <Details title="Perbandingan model dan pasar">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs sm:text-sm tabular-nums">
              <thead className="text-xs text-zinc-400">
                <tr>
                  <th className="pb-2 text-left font-medium">Sumber</th>
                  {['Kandang', 'Seri', 'Tandang', 'Over 2,5'].map((h) => (
                    <th key={h} className="pb-2 font-medium">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map(([label, values]) => (
                  <tr key={label} className="border-t border-[#2A2D38]">
                    <th scope="row" className="py-2 text-left font-medium text-zinc-200">{label}</th>
                    {values.map((v, i) => (
                      <td key={i}>{pct(v)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-zinc-400">
            {a.dataSource}. {a.oddsSource}. Model memakai {a.priorMatches} laga musim ini.
            {Object.entries(a.odds?.updatedAt ?? {}).map(([k,t])=><span className="block" key={k}>Odds {k==="h2h"?"1X2":"2,5"} diperbarui {new Date(t).toLocaleString("id-ID")}</span>)}
          </p>
        </Details>
        {a.bestValue[0] && (
          <Details title="Kandidat simulasi, uji historis masih rugi">
            <p>
              {a.bestValue[0].marketDisplay}: model {pct(a.bestValue[0].probability)}, odds {price(a.bestValue[0].odds)}.
            </p>
            <p className="mt-2 text-xs text-zinc-400">
              Simulasi Premier League 2022/23 hingga 21 Desember 2026 dengan rating musim lalu menghasilkan 87 dari 172 pilihan benar dan rugi 13,28 unit.
            </p>
          </Details>
        )}
      </div>
    </div>
  );
}
