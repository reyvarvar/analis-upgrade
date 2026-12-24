// Only preloaded in the test server. No outgoing HTTP calls.
const date = (days) => new Date(Date.now() + days * 86400000).toISOString();
const a = { id: 1, name: 'Alpha FC' },
  b = { id: 2, name: 'Beta' },
  c = { id: 3, name: 'Gamma' };
const fixture = {
  id: 101,
  status: 'TIMED',
  utcDate: date(1),
  homeTeam: a,
  awayTeam: b,
};
const history = Array.from({ length: 12 }, (_, i) => ({
  ...fixture,
  id: i + 1,
  status: 'FINISHED',
  utcDate: date(-i - 1),
  homeTeam: i % 2 ? a : b,
  awayTeam: i % 2 ? b : a,
  score: { fullTime: { home: 2, away: 1 } },
}));
const calls = {};
global.fetch = async (input) => {
  const url = new URL(input.url || input);
  const path = url.pathname;
  calls[path] = (calls[path] || 0) + 1;
  if (path.includes('odds')) {
    const outcomes = [
      { name: 'Over', price: 3.1, point: 3.5 },
      { name: 'Under', price: 1.4, point: 3.5 },
    ];
    const markets = [
      { key: 'totals', outcomes },
      {
        key: 'h2h',
        outcomes: ['Alpha', 'Draw', 'Beta'].map((name) => ({ name, price: 3 })),
      },
    ];
    const event = {
      home_team: 'Alpha',
      away_team: 'Beta',
      commence_time: fixture.utcDate,
      bookmakers: [
        {
          key: 'test',
          last_update: date(0),
          title: 'Mock ' + calls[path],
          markets,
        },
      ],
    };
    if (path.includes('germany')) event.bookmakers[0].last_update = date(-1);
    if (path.includes('france')) return new Response(null, { status: 429 });
    if (path.includes('italy')) event.commence_time = date(5);
    if (path.includes('spain')) outcomes.forEach((row) => (row.point = 2.5));
    return Response.json([event]);
  }
  if (url.searchParams.has("season")) {
    if (!path.includes("/PL/")) return new Response(null, {status:403});
    const year=Number(url.searchParams.get("season"));
    const teams = Array.from({length:20}, (_, i) => ({id:i+1, name:'Club '+i}));
    const matches = teams.flatMap(homeTeam => teams
      .filter(awayTeam => homeTeam !== awayTeam)
      .map(awayTeam => ({
        ...history[0], homeTeam, awayTeam, stage:'REGULAR_SEASON',
        id:1000 + homeTeam.id * 20 + awayTeam.id,
        utcDate:year + '-12-10T12:00:00Z',
      })));
    return Response.json({matches:matches.slice(0,379)});
  }
  if (path.includes('/CL/')) return new Response(null, { status: 429 });
  if (path === '/v4/matches')
    return Response.json({
      matches: [{ ...fixture, competition: { code: 'PL' } }],
    });
  if (!path.includes('/competitions/'))
    return new Response(null, { status: 404 });
  return Response.json({
    matches: [
      {
        ...fixture,
        homeTeam: { ...a, name: 'Alpha FC', shortName: 'Alpha' },
        awayTeam: { ...b, shortName: 'Call ' + calls[path] },
      },
      { ...fixture, id: 102, awayTeam: c, status: 'SCHEDULED' },
      ...history,
      history[1],
      { ...history[0], id: 50, utcDate: date(2) },
      {
        ...history[0],
        id: 51,
        score: { fullTime: { home: null, away: null } },
      },
    ],
  });
};
