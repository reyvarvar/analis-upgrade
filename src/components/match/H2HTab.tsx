'use client';

import { useEffect, useState } from 'react';
import type { MatchData } from '@/types/match';

export function H2HTab({ match }: { match: MatchData }) {
  const [games, setGames] = useState<MatchData[] | null>(null);
  const [failed, setFailed] = useState(false);
  const league = match.competition?.code;
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/h2h?league=${league}&matchId=${match.id}`, {signal: controller.signal})
      .then(async r => {
        if (!r.ok) throw Error();
        const {matches} = await r.json();
        if (!Array.isArray(matches)) throw Error();
        if (!controller.signal.aborted) setGames(matches);
      }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [match.id, league]);
  if (failed) return <p role="alert" className="p-4 text-rose-300">Riwayat gagal dimuat. Buka ulang tab untuk mencoba lagi.</p>;
  if (!games) return <p role="status">Memuat riwayat…</p>;
  if (!games.length) return <p className="p-4 text-zinc-300">Belum ada pertemuan di kompetisi ini musim berjalan.</p>;
  const wins = (id: number) => games.filter(g => {
    const {home,away} = g.score!.fullTime!;
    return g.homeTeam.id === id ? home! > away! : away! > home!;
  }).length;
  const a = wins(match.homeTeam.id), b = wins(match.awayTeam.id);
  return <section className="rounded-2xl border border-[#2A2D38] bg-[#181A22] p-4 text-sm">
    <h3 className="font-bold">Pertemuan musim ini</h3>
    <p className="my-3 text-zinc-300">{match.homeTeam.name} menang {a} · Seri {games.length-a-b} · {match.awayTeam.name} menang {b}</p>
    {games.map(g => <p key={g.id} className="border-t border-zinc-700 py-3">
      {new Date(g.utcDate).toLocaleDateString('id-ID')} · {g.homeTeam.name} <strong>{g.score?.fullTime?.home} – {g.score?.fullTime?.away}</strong> {g.awayTeam.name}
    </p>)}
  </section>;
}
