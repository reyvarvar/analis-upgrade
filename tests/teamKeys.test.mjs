import test from 'node:test';
import assert from 'node:assert/strict';
import { readTeam, localConfig } from '../src/lib/teamKeys.mjs';

test('team import only reads sports keys, including Windows files', () => {
  const team = readTeam('FOOTBALL_DATA_KEY="demo"\r\nODDS_API_KEY=mock\r\nAPI_FOOTBALL_KEY=reserve\r\nDEEPSEEK_API_KEY=ignore\nGEMINI_API_KEY=ignore\nDEEPSEEK_REQUEST_LIMIT=80\nOTHER=ignore');
  assert.deepEqual(team, {FOOTBALL_DATA_KEY:'demo', ODDS_API_KEY:'mock', API_FOOTBALL_KEY:'reserve'});
  const config = localConfig({...team, DEEPSEEK_API_KEY:'private'});
  assert.match(config, /DEEPSEEK_API_KEY=private\nGEMINI_API_KEY=\nDEEPSEEK_REQUEST_LIMIT=0\nGEMINI_REQUEST_LIMIT=0\n$/);
  assert.doesNotMatch(config, /ignore/);
});
test('missing key and injected env lines are rejected', () => {
  assert.throws(() => readTeam('ODDS_API_KEY=test'));
  assert.throws(() => localConfig({FOOTBALL_DATA_KEY:'test\nOTHER=value'}));
});
