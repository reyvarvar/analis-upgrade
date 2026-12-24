// Run npm run build first. Node 20+.
const { test, after, before } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const port = String(20000 + (process.pid % 20000));
const base = 'http://127.0.0.1:' + port;
const server = spawn(
  process.execPath,
  [
    '-r',
    './tests/mocks.cjs',
    'node_modules/next/dist/bin/next',
    'start',
    '-H',
    '127.0.0.1',
    '-p',
    port,
  ],
  {
    env: { ...process.env, DEEPSEEK_API_KEY: '', DEEPSEEK_REQUEST_LIMIT: '0', FOOTBALL_DATA_KEY: 'test', ODDS_API_KEY: 'test', DEEPSEEK_API_KEY: '', DEEPSEEK_REQUEST_LIMIT: '0' },
    stdio: 'inherit',
  },
);
after(() => server.kill());
before(async () => {
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(base)).ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  throw Error('Server did not start');
});
const get = (path) => fetch(base + '/api/' + path).then((r) => r.json());
const analyze = (leagueCode, matchId = 101, route = 'analyze') =>
  fetch(base + '/api/' + route, {
    method: 'POST',
    body: JSON.stringify({ leagueCode, matchId }),
  });
test('ALL, TIMED and SCHEDULED', async () => {
  assert.equal((await get('matches?league=ALL')).matches.length, 1);
  assert.equal((await get('matches?league=PL')).matches.length, 2);
});
test('No projections with bad input or insufficient history', async () => {
  assert.equal((await analyze('ALL')).status, 400);
  assert.equal((await analyze('PL', 102)).status, 422);
});
test('Concurrent requests share league and odds. Reject 3.5 as 2.5', async () => {
  const responses = await Promise.all(
    Array.from({ length: 10 }, () => analyze('PL')),
  );
  for (const r of responses) {
    const { analysis: x } = await r.json();
    assert.equal(x.modelVersion,'elo-v2-prior');
    assert.equal(x.ratingFallback, false);
    assert.match(x.dataSource, /379\/380 laga/);
    assert.ok(x.odds.updatedAt.h2h);
    assert.equal(x.odds.bookmaker, 'Mock 1');
    assert.equal(x.odds.markets.totals, null);
    assert.equal(x.form.home.last5.results, 'LWLWL');
    assert.equal(x.form.away.last10.results, 'WLWLWLWLWL');
    assert.equal(x.form.home.last10.gf, 15);
    for (const key of ['bestValue', 'candidate', 'decision'])
      assert.equal(Object.hasOwn(x, key), false);
    assert.ok(
      Math.abs(
        Object.values(x.poisson.probabilities).reduce((a, b) => a + b) - 100,
      ) < 0.02,
    );
  }
  assert.equal(
    (await get('matches?league=PL')).matches[0].awayTeam.shortName,
    'Call 1',
  );
});
test('H2H excludes duplicates, invalid scores and future results', async () => {
  const { matches } = await get('h2h?league=PL&matchId=101');
  assert.deepEqual(
    matches.map((m) => m.id),
    [1, 2, 3, 4, 5],
  );
});
test('Wrong kickoff has no odds, valid 2.5 survives on legacy endpoint', async () => {
  assert.equal((await (await analyze('SA')).json()).analysis.odds, null);
  assert.equal(
    (await (await analyze('PD', 101, 'odds')).json()).analysis.odds.markets
      .totals.line,
    2.5,
  );
});
test('Stale prices are excluded', async () => {
  const { analysis } = await (await analyze('BL1')).json();
  assert.equal(analysis.modelVersion,'elo-v2');
  assert.equal(analysis.ratingFallback, true);
  assert.match(analysis.dataSource, /Rating cadangan/);
  assert.equal(Object.hasOwn(analysis, 'decision'), false);
  assert.equal(analysis.odds, null);
});
test('Rate limits do not fabricate results', async () => {
  const { analysis } = await (await analyze('FL1')).json();
  assert.equal(analysis.odds, null);
  assert.equal(Object.hasOwn(analysis, 'bestValue'), false);
  assert.equal((await analyze('CL')).status, 503);
  assert.equal((await analyze('PL')).status, 200);
});
test('Results endpoint only exposes finished regular scores',async()=>{
 const {results}=await get('results?league=PL');
 assert.ok(results.length>0);
 assert.ok(results.every(r=>r.id<50 && r.h===2 && r.a===1));
 assert.equal((await fetch(base+'/api/results?league=ALL')).status,400);
});
test('Premium endpoint is local, same-origin and off by default', async () => {
  const post = (headers) =>
    fetch(base + '/api/premium', {
      method: 'POST',
      headers,
      body: JSON.stringify({ leagueCode: 'PL', matchId: 101 }),
    });
  assert.equal((await get('premium')).enabled, false);
  assert.equal((await post({})).status, 403);
  assert.equal((await post({ origin: 'https://example.com' })).status, 403);
  assert.equal((await post({ origin: base, 'x-forwarded-for': '203.0.113.5' })).status, 403);
  assert.equal((await post({ origin: base })).status, 409);
});
