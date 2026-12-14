#!/usr/bin/env node
/** Read-only replay through the authoritative scorer; no inference or alternate scoring. */
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {hash} from '../../scripts/test-card-inventory.mjs';
import {scoreAnswer,preview} from '../../src/benchmark/test-cards/core.mjs';
const root=resolve(import.meta.dirname,'../..'),read=p=>JSON.parse(readFileSync(resolve(root,p),'utf8'));
const manifest=read('experiments/structured-output/reference-selection.json');
const sha=p=>createHash('sha256').update(readFileSync(resolve(root,p))).digest('hex');
for(const f of manifest.files)assert.equal(sha(f.path),f.sha256,f.path);
for(const t of manifest.tests)assert.equal(sha(t.schema),t.schemaSha256,t.schema);
const rows=[],pairs=new Map();
for(const name of readdirSync(resolve(root,'docs/benchmarks/runs')).filter(f=>f.endsWith('.json')).sort()){
 const path='docs/benchmarks/runs/'+name,a=read(path);
 if(!a.plan?.id?.startsWith('structured-output-mini-'))continue;
 const mode=a.settings.structuredOutput.mode,plan=read('plans/'+a.plan.id+'.json');
 assert.ok(manifest.modes.includes(mode));assert.equal(a.schemaVersion,19);assert.equal(a.purpose,'discovery');
 assert.deepEqual(a.plan.definition,plan);assert.equal(a.budget,manifest.outputTokens);
 assert.equal(a.dependencies.arcanai,'github:jasonmcalpin/ArcanAI#'+manifest.approvedArcanaiRevision);
 assert.equal(a.externalRuntime.context,manifest.contextTokens);
 const tests=new Map(a.tests.map(t=>[t.card.id,t]));assert.equal(tests.size,manifest.tests.length);
 for(const d of manifest.tests){const t=tests.get(d.id);assert.equal(t.digest,d.definitionDigest);assert.equal(hash(t.card),d.definitionDigest);assert.equal(t.card.revision,d.revision);}
 const c=a.candidates[0];assert.equal(a.candidates.length,1);assert.equal(c.qualification.status,'discovery-only');assert.equal(c.qualification.canonical,false);
 assert.deepEqual(c.observations.flatMap(o=>o.generations??[]),c.generations);
 let count=0;
 for(const o of c.observations){
  const t=tests.get(o.testId);assert.equal(o.definitionDigest,t.digest);
  assert.deepEqual(o.outputs.flat(),o.generations.map(g=>g.result.final));
  for(const [i,answers]of o.outputs.entries())assert.deepEqual(scoreAnswer(t.card,answers),o.scores[i],o.testId+' semantic replay');
  const turns=preview(t.card),spec={mode,schema:read(manifest.tests.find(d=>d.id===o.testId).schema)};let history=[];
  for(const [i,g]of o.generations.entries()){
   const n=i%turns.length;if(n===0)history=[];
   const messages=t.card.input.history?[...history,...turns[n]]:turns[n];
   assert.deepEqual(g.request.messages,messages);assert.deepEqual(g.result.invocation.messages,messages);
   assert.deepEqual(g.request.structuredOutput,spec);assert.deepEqual(g.result.invocation.structuredOutput,spec);
   const r=g.result,s=r.providerResponse.structuredOutput;
   assert.equal(r.raw,r.final);assert.equal(r.final,r.providerResponse.text);assert.equal(s.mode,mode);assert.deepEqual(s.schema,spec.schema);
   assert.equal(s.enforcement,mode==='native-schema'?'provider-requested':'prompted');
   assert.equal(r.metrics.structuredValidationMs,s.validationMs);assert.ok(s.validationMs>=0);
   assert.equal(g.request.maxNewTokens,a.budget);assert.equal(r.contextUsage.outputAllocation,a.budget);
   assert.equal(r.contextUsage.allocated,a.externalRuntime.context);assert.ok(r.contextUsage.inputTokens+a.budget<=a.externalRuntime.context);
   assert.equal(g.request.tools,undefined);assert.ok(!r.providerResponse.toolCalls?.length,'shape does not authorize tools');
   if(t.card.input.history)history.push(...turns[n],{role:'assistant',content:r.final});count++;
  }
  const key=o.testId,entry={mode,card:t.card,first:o.generations[0].request.messages,schema:spec.schema};
  if(pairs.has(key)){const p=pairs.get(key);assert.notEqual(p.mode,mode);assert.deepEqual(entry.card,p.card);assert.deepEqual(entry.first,p.first);assert.deepEqual(entry.schema,p.schema);}else pairs.set(key,entry);
 }
 rows.push({artifact:path,sha256:sha(path),mode,completion:c.completionStatus,observations:c.observations.length,generations:count,qualification:c.qualification.status,semanticReplay:true,exactHistories:true,originalProviderOutputPreserved:true,contextFits:true,structuredAssessmentSeparate:true});
}
assert.equal(rows.length,2);assert.equal(new Set(rows.map(r=>r.mode)).size,2);assert.equal(rows.reduce((n,r)=>n+r.observations,0),manifest.plannedCaseObservations);assert.equal(rows.reduce((n,r)=>n+r.generations,0),manifest.plannedGenerations);
const oldPaths=execFileSync('git',['ls-tree','-r','--name-only',manifest.baseline,'docs/benchmarks/runs'],{cwd:root,encoding:'utf8'}).trim().split('\n');
for(const p of oldPaths)assert.deepEqual(readFileSync(resolve(root,p)),execFileSync('git',['show',manifest.baseline+':'+p],{cwd:root,maxBuffer:32*1024*1024}),p+' historical mutation');
const old=JSON.parse(execFileSync('git',['show',manifest.baseline+':catalog/model-runtime-catalog.json'],{cwd:root,maxBuffer:32*1024*1024}));const current=read('catalog/model-runtime-catalog.json'),profiles=new Map(current.profiles.map(p=>[p.id,p]));
for(const p of old.profiles){const now=profiles.get(p.id);assert.ok(now,p.id);assert.deepEqual(now.currentQualification,p.currentQualification,p.id+' qualification');assert.deepEqual(now.evaluation,p.evaluation,p.id+' conditions');}
assert.deepEqual(current.activeScorerRevisions,old.activeScorerRevisions);assert.deepEqual(current.declaredModelsWithoutEvidence,old.declaredModelsWithoutEvidence);
assert.equal(current.profiles.length,old.profiles.length+2);
console.log(JSON.stringify({frozenSelectionUnchanged:true,historicalRunFilesUnchanged:oldPaths.length,historicalRawJsonUnchanged:oldPaths.filter(p=>p.endsWith('.json')).length,historicalProfilesAndQualificationsUnchanged:old.profiles.length,newProfiles:2,plannedJobs:2,completedArtifacts:rows.length,pairedCases:pairs.size,rows},null,2));
