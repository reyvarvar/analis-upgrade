import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { review, reserve } from '../scripts/advisor.mjs';
async function sandbox(t) {
  const dir = await mkdtemp(join(tmpdir(), 'review-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}
const local = {
  match: { kickoff: '2099-01-01' },
  analysis: { poisson: { overUnder: { over25: 52 } }, bestValue: [] },
};
test('Persistent cap survives parallel runs', async (t) => {
  const dir = await sandbox(t);
  const calls = await Promise.allSettled(
    Array.from({ length: 10 }, () => reserve(dir, 'deepseek', '2')),
  );
  assert.equal(calls.filter((x) => x.status === 'fulfilled').length, 2);
  await assert.rejects(reserve(dir, 'deepseek', 2), /tercapai/);
  await assert.rejects(reserve(dir, 'deepseek', 501), /valid/);
});
test('Preview, disabled mode and cached review avoid paid calls', async (t) => {
  const dir = await sandbox(t);
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    if (url.startsWith('http://127.')) return Response.json(local);
    calls++;
    const body = JSON.parse(init.body);
    assert.equal(body.thinking.type, 'disabled');
    assert.equal(body.max_tokens, 350);
    return Response.json({ choices: [{ message: { content: 'test' } }] });
  });
  const env = { DEEPSEEK_API_KEY: 'dummy' };
  await review('PL', 1, 'preview', env, dir);
  await assert.rejects(review('PL', 1, 'deepseek', env, dir), /Nonaktif/);
  assert.equal(calls, 0);
  env.DEEPSEEK_REQUEST_LIMIT = '1';
  for (let i = 0; i < 2; i++)
    assert.equal(
      (await review('PL', 1, 'deepseek', env, dir)).summary.text,
      'test',
    );
  assert.equal(calls, 1);
});
test('Dual review reuses cited news, keeps credentials isolated and leaves probabilities alone', async (t) => {
  const dir = await sandbox(t);
  const env = {
    GEMINI_API_KEY: 'g-private',
    DEEPSEEK_API_KEY: 'd-private',
    GEMINI_REQUEST_LIMIT: '1',
    DEEPSEEK_REQUEST_LIMIT: '1',
  };
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    if (url.startsWith('http://127.')) return Response.json(local);
    if (url.includes('googleapis')) {
      assert.ok(!JSON.stringify(init).includes('d-private'));
      return Response.json({
        steps: [
          { type: 'google_search_result' },
          {
            type: 'model_output',
            content: [
              {
                type: 'text',
                text: 'Bek diragukan',
                annotations: [
                  { type: 'url_citation', url: 'https://example.org/news' },
                ],
              },
            ],
          },
        ],
      });
    }
    assert.ok(!JSON.stringify(init).includes('g-private'));
    assert.match(init.body, /Bek diragukan/);
    return Response.json({ choices: [{ message: { content: 'Cek ulang' } }] });
  });
  await review('PL', 1, 'gemini', env, dir);
  const report = await review('PL', 1, 'dual', env, dir);
  assert.equal(report.input.active.over25, 52);
  assert.equal(report.news.sources.length, 1);
});
test('No sources means no follow-up call', async (t) => {
  const dir = await sandbox(t);
  const env = {
    GEMINI_API_KEY: 'g',
    DEEPSEEK_API_KEY: 'd',
    GEMINI_REQUEST_LIMIT: '1',
    DEEPSEEK_REQUEST_LIMIT: '1',
  };
  t.mock.method(globalThis, 'fetch', async (url) =>
    Response.json(url.startsWith('http://127.') ? local : { steps: [] }),
  );
  await assert.rejects(review('PL', 1, 'dual', env, dir), /sumber/);
  assert.equal(await reserve(dir, 'deepseek', 1), 1);
});
import { tokenEstimate } from '../scripts/advisor.mjs';
test('Estimate only billed Flash tokens and return null on missing usage', () => {
  assert.deepEqual(
    tokenEstimate({ prompt_tokens: 1500, completion_tokens: 350 }),
    { peakUSD: 0.00087, offPeakUSD: 0.000435 },
  );
  assert.equal(
    tokenEstimate({
      prompt_tokens: 1000,
      prompt_cache_hit_tokens: 1000,
      completion_tokens: 0,
    }).peakUSD,
    0.000006,
  );
  assert.equal(tokenEstimate(undefined), null);
});
