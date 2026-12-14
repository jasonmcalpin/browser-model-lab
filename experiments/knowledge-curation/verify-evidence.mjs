#!/usr/bin/env node
/** Replay immutable answers with the existing scorer and verify the frozen campaign. No inference. */
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {hash} from '../../scripts/test-card-inventory.mjs';
import {scoreAnswer,preview} from '../../src/benchmark/test-cards/core.mjs';
const root=resolve(import.meta.dirname,'../..');
const read=p=>JSON.parse(readFileSync(resolve(root,p),'utf8'));
const manifest=read('experiments/knowledge-curation/reference-manifest.json');
const campaign=read('experiments/knowledge-curation/campaign.json');
for(const f of manifest.files) assert.equal(createHash('sha256').update(readFileSync(resolve(root,f.path))).digest('hex'),f.sha256,f.path);
for(const d of manifest.definitions)assert.equal(hash(read(d.source)),d.digest,d.source);
const plans=new Map(campaign.groups.flatMap(g=>g.plans.map(id=>[id,read('plans/'+id+'.json')])));
const rows=[];
for(const name of readdirSync(resolve(root,'docs/benchmarks/runs')).filter(f=>f.endsWith('.json')).sort()){
 const path='docs/benchmarks/runs/'+name,a=read(path);
 if(!plans.has(a.plan?.id)) continue;
 const plan=plans.get(a.plan.id);
 assert.equal(a.schemaVersion,19);assert.equal(a.purpose,'discovery');
 assert.deepEqual(a.plan.definition,plan);assert.equal(a.budget,plan.matrix.maxNewTokens[0]);
 const tests=new Map(a.tests.map(t=>[t.card.id,t]));
 assert.equal(tests.size,manifest.definitions.length);
 for(const d of manifest.definitions){const t=tests.get(d.id);assert.equal(t.digest,d.digest);assert.equal(hash(t.card),d.digest);}
 for(const c of a.candidates){
  assert.equal(c.qualification.status,'discovery-only');assert.equal(c.observations.length,tests.size);
  assert.deepEqual(c.observations.flatMap(o=>o.generations??[]),c.generations,'Generation lifecycle copies agree');
  let generations=0,scored=0;
  for(const o of c.observations){
   const t=tests.get(o.testId);assert.ok(t);assert.equal(o.definitionDigest,t.digest);
   assert.deepEqual((o.outputs??[]).flat(),(o.generations??[]).map(g=>g.result.final),o.testId+' scorer sees provider answers');
   for(const [i,answers]of(o.outputs??[]).entries()){
    assert.deepEqual(scoreAnswer(t.card,answers),o.scores[i],o.testId+' replay');scored++;
   }
   const turns=preview(t.card);let history=[];
   for(const [i,g]of(o.generations??[]).entries()){
    const n=i%turns.length;if(n===0)history=[];
    const expected=t.card.input.history?[...history,...turns[n]]:turns[n];
    assert.deepEqual(g.request.messages,expected,o.testId+' model-visible history');
    assert.deepEqual(g.result.invocation.messages,expected,o.testId+' native invocation history');
    assert.equal(g.request.maxNewTokens,a.budget);
    assert.equal(g.result.final,g.result.providerResponse.text,o.testId+' provider visible output preserved');
    assert.equal(g.result.contextUsage.allocated,a.externalRuntime.context);
    assert.ok(g.result.contextUsage.inputTokens+a.budget<=a.externalRuntime.context);
    if(t.card.input.history)history.push(...turns[n],{role:'assistant',content:g.result.final});
    generations++;
   }
  }
  rows.push({artifact:path,sha256:createHash('sha256').update(readFileSync(resolve(root,path))).digest('hex'),plan:a.plan.id,candidate:c.candidateId,completion:c.completionStatus,observations:c.observations.length,scoredTrials:scored,generations,qualification:c.qualification.status,scoringReplay:true,exactModelVisibleHistories:true,providerVisibleOutputPreserved:true,preparedContextFits:true});
 }
}
assert.equal(rows.length,manifest.plannedJobs,'Incomplete or duplicate campaign jobs');
const oldPaths=execFileSync('git',['ls-tree','-r','--name-only',manifest.bmlBaseline,'docs/benchmarks/runs'],{cwd:root,encoding:'utf8'}).trim().split('\n');
for(const p of oldPaths)assert.deepEqual(readFileSync(resolve(root,p)),execFileSync('git',['show',manifest.bmlBaseline+':'+p],{cwd:root,maxBuffer:32*1024*1024}),p+' historical mutation');
console.log(JSON.stringify({frozenDefinitionsUnchanged:true,historicalRunFilesUnchanged:oldPaths.length,plannedJobs:manifest.plannedJobs,completedArtifacts:rows.length,rows},null,2));
