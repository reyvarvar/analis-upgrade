'use client';
import { useState, useEffect } from 'react';
import {
  type Entry,
  readEntries,
  saveEntries,
  settle,
  report,
} from '@/lib/journal';

export function Journal() {
  const [now, setNow] = useState(Date.now);
  const [items, setItems] = useState<Entry[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [filter, setFilter] = useState('');
  useEffect(() => {
    const error = () => setMessage('Penyimpanan lokal tidak tersedia.');
    const load = () => {
      try {
        setItems(readEntries());
      } catch {
        error();
      }
    };
    load();
    const timer = setInterval(() => setNow(Date.now()), 60000);
    window.addEventListener('journal-change', load);
    window.addEventListener('journal-error', error);
    window.addEventListener('storage', load);
    return () => {
      clearInterval(timer);
      window.removeEventListener('journal-change', load);
      window.removeEventListener('journal-error', error);
      window.removeEventListener('storage', load);
    };
  }, []);
  const rows = items.filter((e) => !filter || e.version === filter);
  const stats = report(rows);
  const leagues = Array.from(
    new Set(
      rows
        .filter((e) => !e.result && Date.parse(e.kickoff) < now)
        .map((e) => e.league),
    ),
  );
  async function update() {
    setBusy(true);
    const failed: string[] = [];
    try {
      for (const league of leagues) {
        try {
          const res = await fetch(
            '/api/results?league=' + encodeURIComponent(league),
          );
          if (!res.ok) throw Error();
          const { results } = await res.json();
          saveEntries(settle(readEntries(), league, results));
        } catch {
          failed.push(league);
        }
      }
      setMessage(
        failed.length
          ? 'Belum bisa memperbarui ' + failed.join(', ')
          : 'Selesai diperiksa. Hasil yang belum final tetap menunggu.',
      );
    } finally {
      setBusy(false);
    }
  }
  if (!items.length && !message) return null;
  return (
    <details className="mb-5 rounded-2xl bg-[#14161C] border border-[#282933] p-4 text-sm">
      <summary className="cursor-pointer font-bold">
        Jurnal prediksi · {items.length} laga
      </summary>
      <p className="my-3 text-zinc-400">
        Hanya prediksi pertama sebelum kickoff, maksimal 500 di browser ini.
        Hasil reguler musim berjalan diperiksa per liga tanpa AI.
      </p>
      <div className="flex flex-wrap gap-3">
        <select
          aria-label="Versi model"
          className="bg-zinc-800 rounded p-2"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="">Semua model</option>
          {Array.from(new Set(items.map((e) => e.version))).map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        <button
          className="bg-sky-800 rounded p-2 disabled:opacity-50"
          disabled={busy || !leagues.length}
          onClick={update}
        >
          {busy ? 'Memeriksa…' : 'Periksa hasil (' + leagues.length + ' liga)'}
        </button>
      </div>
      <p role="status" className="my-2 text-zinc-300">
        {message}
      </p>
      {stats.n > 0 ? (
        <p className="my-3">
          Benar 1X2 {stats.hits}/{stats.n} (
          {((100 * stats.hits) / stats.n).toFixed(1)}%) · Keyakinan rata-rata{' '}
          {stats.confidence?.toFixed(1)}% · Benar O/U 2,5 {stats.overHits}/
          {stats.n} · Brier 1X2 {stats.brier?.toFixed(3)} (lebih kecil lebih
          baik)
        </p>
      ) : (
        <p>Belum ada skor akhir.</p>
      )}
      <div className="mt-3 max-h-60 overflow-auto">
        {rows.map((e) => (
          <div
            key={e.league + e.id}
            className="border-t border-zinc-800 py-2 flex flex-wrap justify-between gap-2"
          >
            <span>
              {new Date(e.kickoff).toLocaleDateString('id-ID')} · {e.teams}
            </span>
            <span className="tabular-nums">
              1/X/2 {e.probabilities.map((v) => v.toFixed(1) + '%').join(' / ')}{' '}
              · Over 2,5 {e.over.toFixed(1)}% ·{' '}
              {e.result ? e.result.h + '–' + e.result.a : 'Menunggu'}
            </span>
          </div>
        ))}
      </div>
    </details>
  );
}
