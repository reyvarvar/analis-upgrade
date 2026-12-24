import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { monthRoot, parseReport, premium, settings, status } from '../src/lib/premium.mjs';
import { localConfig } from '../src/lib/teamKeys.mjs';

const data = {
  match: { matchId: 1, homeTeam: 'A', awayTeam: 'B' },
  analysis: {
    form: {},
    priorMatches: 9,
    expectedGoals: { home: 1, away: 1 },
    poisson: { probabilities: { homeWin: 50, draw: 25, awayWin: 25 }, overUnder: { over25: 52 }, btts: { yes: 50 } },
    baseline: {},
    reference: { market: [40, 30, 30], marketOver: 48 },
  },
};
const good = JSON.stringify({ ringkasan: 'Ringkas', alasan: ['Satu'], pasar: 'Beda', risiko: [], dicek: [] });
const env = { DEEPSEEK_API_KEY: 'dummy', DEEPSEEK_REQUEST_LIMIT: '1' };
async function sandbox(t) {
  const dir = await mkdtemp(join(tmpdir(), 'premium-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

test('Premium explains why it is off and never calls out', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => assert.fail('called'));
  assert.match(settings({}).reason, /API_KEY/);
  assert.match(settings({ DEEPSEEK_API_KEY: 'x', DEEPSEEK_REQUEST_LIMIT: '0' }).reason, /LIMIT/);
  await assert.rejects(premium(data, {}, await sandbox(t)), /API_KEY/);
  assert.equal(fetch.mock.callCount(), 0);
});
test('Double clicks and repeats use one paid call and include market data', async (t) => {
  const dir = await sandbox(t);
  const fetch = t.mock.method(globalThis, 'fetch', async (_, init) => {
    const body = JSON.parse(init.body);
    assert.equal(body.response_format.type, 'json_object');
    assert.equal(JSON.parse(body.messages[1].content).pasar.persen.homeWin, 40);
    assert.ok(!init.body.includes('dummy'));
    return Response.json({ choices: [{ message: { content: good } }], usage: { prompt_tokens: 800, completion_tokens: 300 } });
  });
  const [a, b] = await Promise.all([premium(data, env, dir), premium(data, env, dir)]);
  assert.deepEqual(a, b);
  assert.equal((await premium(data, env, dir)).cached, true);
  assert.equal(fetch.mock.callCount(), 1);
  assert.equal((await status(env, dir)).used, 1);
});
test('Provider failures become clear messages without the key', async (t) => {
  for (const [code, text] of [[401, /ditolak/], [402, /Saldo/], [429, /membatasi/]]) {
    t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: code }));
    await assert.rejects(premium(data, env, await sandbox(t)), (e) => text.test(e.message) && !e.message.includes('dummy'));
  }
  assert.throws(() => parseReport('{"ringkasan":'), /tidak lengkap/);
  assert.throws(() => parseReport(undefined), /tidak lengkap/);
});
test('Monthly quota blocks at the limit and resets next month', async (t) => {
  assert.notEqual(monthRoot('x', new Date(2026, 11, 31)), monthRoot('x', new Date(2027, 0, 1)));
  const dir = await sandbox(t);
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ choices: [{ message: { content: good } }] }),
  );
  await premium(data, env, dir);
  const other = { ...data, match: { matchId: 2 } };
  await assert.rejects(premium(other, env, dir), /bulan ini habis/);
  assert.equal(fetch.mock.callCount(), 1);
});
test('Setup writes the chosen limit', () => {
  const values = { FOOTBALL_DATA_KEY: 'demo', DEEPSEEK_API_KEY: 'x' };
  assert.match(localConfig(values, '20'), /DEEPSEEK_REQUEST_LIMIT=20\n/);
  assert.throws(() => localConfig(values, '900'));
});
