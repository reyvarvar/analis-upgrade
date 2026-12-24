import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {review,reserve} from '../scripts/advisor.mjs';
async function sandbox(t){
  const dir=await mkdtemp(join(tmpdir(),'review-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  return dir;
}
const local={match:{kickoff:'2099-01-01'},analysis:{poisson:{overUnder:{over25:52}},bestValue:[]}};
test('Persistent cap survives parallel runs',async t=>{
  const dir=await sandbox(t);
  const calls=await Promise.allSettled(Array.from({length:10},()=>reserve(dir,'deepseek','2')));
  assert.equal(calls.filter(x=>x.status==='fulfilled').length,2);
  await assert.rejects(reserve(dir,'deepseek',2),/tercapai/);
  await assert.rejects(reserve(dir,'deepseek',501),/valid/);
});
test('Preview, disabled mode and cached review avoid paid calls',async t=>{
  const dir=await sandbox(t);
  let calls=0;
  t.mock.method(globalThis,'fetch',async(url,init)=>{
    if(url.startsWith('http://127.'))return Response.json(local);
    calls++;
    const body=JSON.parse(init.body);
    assert.equal(body.thinking.type,'disabled');
    assert.equal(body.max_tokens,350);
    return Response.json({choices:[{message:{content:'test'}}]});
  });
  const env={DEEPSEEK_API_KEY:'dummy'};
  await review('PL',1,'preview',env,dir);
  await assert.rejects(review('PL',1,'deepseek',env,dir),/Nonaktif/);
  assert.equal(calls,0);
  env.DEEPSEEK_REQUEST_LIMIT='1';
  for(let i=0;i<2;i++)assert.equal((await review('PL',1,'deepseek',env,dir)).summary.text,'test');
  assert.equal(calls,1);
});
