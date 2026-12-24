'use client';
import { useState, useEffect, useRef } from 'react';
import {
  type Entry,
  readEntries,
  saveEntries,
  settle,
  report,
  paired,
  validateEntries,
} from '@/lib/journal';

const control =
  'min-h-11 max-w-full rounded-xl border border-[#343744] bg-[#1C1F27] px-4 py-2 text-sm font-semibold text-zinc-100 hover:bg-[#292D39] disabled:cursor-not-allowed disabled:opacity-50';

function decimal(value: number | null, digits: number) {
  return value === null ? '–' : value.toFixed(digits).replace('.', ',');
}

export function Journal() {
  const fileInput = useRef<HTMLInputElement>(null);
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
  const pair = paired(rows);
  async function restore(file:File) {
    try {
      if (file.size > 2000000) throw Error();
      const incoming = validateEntries(JSON.parse(await file.text()));
      const local = readEntries();
      const extra = incoming.filter(e=>!local.some(x=>x.league===e.league && x.id===e.id));
      if (local.length + extra.length > 500) {
        setMessage('Impor dibatalkan karena total melebihi 500 laga.');
        return;
      }
      saveEntries([...local,...extra].sort((a,b)=>b.created-a.created));
      setMessage(extra.length + ' laga ditambahkan. Catatan lokal dipertahankan.');
    } catch { setMessage('Impor gagal. Periksa format, ukuran file, atau penyimpanan browser.'); }
  }
  function download() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(items)],{type:'application/json'}));
    const a = document.createElement('a');
    a.href=url; a.download='jurnal.json'; a.click();
    setTimeout(()=>URL.revokeObjectURL(url),10000);
  }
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

  return (
    <details className="mb-5 rounded-2xl bg-[#14161C] border border-[#282933] p-4 text-sm">
      <summary className="cursor-pointer font-bold">
        Jurnal prediksi · {items.length} laga
      </summary>
      <p className="my-3 text-zinc-400">
        Hanya prediksi pertama sebelum kickoff, maksimal 500 di browser ini.
        Hasil reguler musim berjalan diperiksa per liga tanpa AI.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="Versi model"
          className={control}
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="">Semua model</option>
          {Array.from(new Set(items.map((e) => e.version))).map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        <button
          className={control}
          type="button"
          disabled={busy || !leagues.length}
          onClick={update}
        >
          {busy ? 'Memeriksa…' : 'Periksa hasil (' + leagues.length + ' liga)'}
        </button>
        <button type="button" className={control} onClick={download} disabled={!items.length}>
          Ekspor JSON
        </button>
        <button type="button" className={control} onClick={() => fileInput.current?.click()}>
          Impor JSON
        </button>
        <input
          hidden
          ref={fileInput}
          type="file"
          accept=".json,application/json"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) void restore(file);
          }}
        />
      </div>
      <p role="status" className="my-2 text-zinc-300">
        {message}
      </p>
      {stats.n > 0 ? (
        <p className="my-3">
          Benar 1X2 {stats.hits}/{stats.n} (
          {decimal((100 * stats.hits) / stats.n, 1)}%) · Keyakinan rata-rata{' '}
          {decimal(stats.confidence, 1)}% · Benar O/U 2,5 {stats.overHits}/
          {stats.n} · Brier 1X2 {decimal(stats.brier, 3)} (lebih kecil lebih
          baik)
        </p>
      ) : (
        <p>Belum ada skor akhir.</p>
      )}
      {stats.n > 0 && pair.model.n < 100 && (
        <p className="my-3 text-amber-300">
          Baru {pair.model.n} laga selesai dengan odds lengkap 1X2. Sampel di bawah 100 laga masih kecil.
        </p>
      )}
      {pair.model.n > 0 && (
        <table className="w-full text-left tabular-nums">
          <caption>{pair.model.n} laga yang sama · makin kecil makin baik</caption>
          <thead>
            <tr><th>Sumber</th><th>Log loss</th><th>Brier</th></tr>
          </thead>
          <tbody>
            {[pair.model, pair.market].map((r, i) => (
              <tr key={i}>
                <td>{i ? 'Pasar' : 'Model'}</td>
                <td>{decimal(r.logLoss, 4)}</td>
                <td>{decimal(r.brier, 4)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div className="mt-3 max-h-60 overflow-auto">
        {rows.map((e) => (
          <div
            key={e.league + e.id}
            className="break-all border-t border-zinc-800 py-2 flex flex-wrap justify-between gap-2"
          >
            <span>
              {new Date(e.kickoff).toLocaleDateString('id-ID')} · {e.teams}
            </span>
            <span className="tabular-nums">
              1/X/2 {e.probabilities.map((v) => decimal(v, 1) + '%').join(' / ')}{' '}
              · Over 2,5 {decimal(e.over, 1)}% ·{' '}
              {e.result ? e.result.h + '–' + e.result.a : 'Menunggu'}
            </span>
          </div>
        ))}
      </div>
    </details>
  );
}
