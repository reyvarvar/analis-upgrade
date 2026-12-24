'use client';

import { useEffect, useRef, useState } from 'react';
import { teamKeys, personalKeys, readTeam, localConfig } from '@/lib/teamKeys.mjs';

const labels: Record<string, string> = {
  FOOTBALL_DATA_KEY: 'Football-Data.org · wajib untuk jadwal',
  ODDS_API_KEY: 'The Odds API · opsional',
  API_FOOTBALL_KEY: 'API-Football · cadangan',
  DEEPSEEK_API_KEY: 'DeepSeek',
  GEMINI_API_KEY: 'Gemini',
};

export function ApiSetup() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [local, setLocal] = useState(false);
  const [keys, setKeys] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');
  const [limit, setLimit] = useState('150');

  useEffect(() => {
    setLocal(['localhost', '127.0.0.1', '[::1]'].includes(location.hostname));
  }, []);
  if (!local || process.env.NODE_ENV !== 'development') return null;

  function field(name: string) {
    return (
      <label key={name} className="block text-sm text-zinc-300">
        {labels[name]}
        <input type="password" autoComplete="off" placeholder={name}
          className="mt-1 block w-full rounded-lg bg-zinc-900 border border-zinc-700 p-2 text-white"
          value={keys[name] || ''}
          onChange={e => { setKeys({ ...keys, [name]: e.target.value }); setMessage(''); }} />
      </label>
    );
  }

  function download() {
    try {
      const url = URL.createObjectURL(new Blob([localConfig(keys, keys.DEEPSEEK_API_KEY ? Number(limit) : 0)], {type: 'text/plain'}));
      const link = document.createElement('a');
      link.href = url;
      link.download = '.env.local';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      setKeys({});
      setMessage('Cek nama file .env.local di folder proyek, lalu restart npm run dev.');
    } catch (error) {
      setMessage((error as Error).message);
    }
  }

  return (
    <>
      <button onClick={() => dialog.current?.showModal()}
        className="rounded-xl bg-zinc-800 px-3 py-2 text-sm font-bold whitespace-nowrap">Atur API</button>
      <dialog ref={dialog} onClose={() => { setKeys({}); setMessage(''); }}
        className="m-auto w-[min(92vw,460px)] rounded-2xl bg-[#12141A] p-6 text-white backdrop:bg-black/70">
        <div className="flex justify-between items-center">
          <h2 className="text-xl font-bold">API bola tim</h2>
          <button onClick={() => dialog.current?.close()}>Tutup</button>
        </div>
        <p className="my-3 text-sm text-zinc-300">Isi manual atau impor file tim. Hanya tiga key bola yang dibaca.</p>
        <input type="file" aria-label="Impor konfigurasi tim" className="w-full text-sm"
          onChange={async e => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (!file) return;
            try {
              if (file.size > 16384) throw Error('Pilih file konfigurasi kecil, maksimal 16 KB.');
              const team = readTeam(await file.text());
              if (!dialog.current?.open) return;
              setKeys(old => ({...old, ODDS_API_KEY: '', API_FOOTBALL_KEY: '', ...team}));
              setMessage('Key bola berhasil dibaca. Simpan konfigurasi untuk menggunakannya.');
            } catch (error) { setMessage((error as Error).message); }
          }} />
        <div className="my-4 space-y-3">
          {teamKeys.map(field)}
          <h3 className="font-bold">AI pribadi · opsional</h3>
          {personalKeys.map(field)}
          <label className="block text-sm text-zinc-300">
            Batas analisis DeepSeek per bulan
            <input type="number" min="0" max="500" value={limit}
              onChange={e => setLimit(e.target.value)}
              className="mt-1 block w-full rounded-lg bg-zinc-900 border border-zinc-700 p-2 text-white" />
          </label>
        </div>
        <p className="text-sm text-zinc-300">Batas DeepSeek hanya berlaku jika key-nya diisi. Gemini tetap nonaktif. Simpan file di sebelah package.json. Jika sudah ada .env.local, gabungkan isinya secara manual agar pengaturan lama tetap ada. Jangan bagikan file pribadi.</p>
        <button onClick={download} className="mt-4 w-full rounded-xl bg-rose-600 p-3 font-bold">Unduh .env.local</button>
        <p role="status" className="mt-2 text-sm text-amber-200">{message}</p>
      </dialog>
    </>
  );
}
