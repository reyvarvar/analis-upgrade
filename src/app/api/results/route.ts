import { getMatches, leagues } from '@/lib/api/footballData';

export async function GET(request: Request) {
  const league = new URL(request.url).searchParams.get('league') || '';
  if (!leagues.includes(league))
    return Response.json({ error: 'Liga tidak valid' }, { status: 400 });
  const data = await getMatches(league);
  if (!data)
    return Response.json({ error: 'Hasil belum tersedia' }, { status: 503 });
  const results = data.matches.flatMap((m) => {
    const score = m.score?.fullTime;
    if (
      m.status !== 'FINISHED' ||
      !score ||
      Date.parse(m.utcDate) >= Date.now() ||
      (m.score?.duration && m.score.duration !== 'REGULAR') ||
      ![score.home, score.away].every((n) => Number.isInteger(n) && n! >= 0)
    )
      return [];
    return [{ id: m.id, kickoff: m.utcDate, h: score.home, a: score.away }];
  });
  return Response.json({ results });
}
