import { getMatches, upcoming } from '@/lib/api/footballData';

export async function GET(request: Request) {
  const league = new URL(request.url).searchParams.get('league') || 'ALL';
  const data = await getMatches(league);
  if (!data)
    return Response.json(
      {
        error: !process.env.FOOTBALL_DATA_KEY && process.env.NODE_ENV === 'development'
          ? 'FOOTBALL_DATA_KEY belum diisi. Buka Atur API di localhost, simpan .env.local lalu restart server.'
          : 'Jadwal belum tersedia. Periksa akses atau kuota Football-Data.',
      },
      { status: 503 },
    );
  const matches = data.matches
    .filter(upcoming)
    .sort((a, b) => Date.parse(a.utcDate) - Date.parse(b.utcDate))
    .slice(0, 30);
  return Response.json({ matches });
}
