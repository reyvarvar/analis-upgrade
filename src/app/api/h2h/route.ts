import { getMatches, leagues } from '@/lib/api/footballData';
import { history } from '@/lib/math/form';

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const code = params.get('league') || '';
  const id = Number(params.get('matchId'));
  if (!leagues.includes(code) || !Number.isSafeInteger(id) || id <= 0)
    return Response.json({ error: 'Parameter tidak valid' }, { status: 400 });
  const data = await getMatches(code);
  const fixture = data?.matches.find((m) => m.id === id);
  if (!data || !fixture)
    return Response.json({ error: 'Data tidak tersedia' }, { status: 503 });
  const ids = [fixture.homeTeam.id, fixture.awayTeam.id];
  const matches = history(data.matches, fixture)
    .filter((m) => ids.includes(m.homeTeam.id) && ids.includes(m.awayTeam.id))
    .slice(0, 5);
  return Response.json({ matches });
}
