#!/usr/bin/env node
/** Replay existing scorers and verify frozen source/evidence identity; no inference. */
import assert from'node:assert/strict';import{readFileSync}from'node:fs';import{resolve}from'node:path';import{createHash}from'node:crypto';import{execFileSync}from'node:child_process';import{pathToFileURL}from'node:url';
import{repositoryRoot as root,hash}from'../../scripts/test-card-inventory.mjs';import{loadArtifacts}from'../../scripts/benchmark-artifacts.mjs';import{buildNodeRunner}from'../../scripts/node-runner-build.mjs';import{projectReliabilityStudy}from'../../scripts/reliability-study.mjs';
const read=p=>JSON.parse(readFileSync(resolve(root,p),'utf8')),sha=b=>createHash('sha256').update(b).digest('hex');
const manifest=read('experiments/statistical-reliability/reference-manifest.json'),study=read('experiments/statistical-reliability/study.json'),population=read(study.population);
const evidence='docs/benchmarks/verification/statistical-reliability-mini-2026-12-14',source=read(evidence+'/baseline.json').sourceRevision;
for(const f of manifest.files){const bytes=execFileSync('git',['show',source+':'+f.path],{cwd:root,maxBuffer:32*1024*1024});assert.equal(sha(bytes),f.sha256,'Frozen source snapshot '+f.path);}
for(const c of study.conditions)for(const p of c.plans)assert.equal(hash(read(p.path)),p.digest,p.path);
const scoreBundle=await buildNodeRunner(root,'testing',resolve(root,'.artifacts/wp5-replay-scorer'),'src/benchmark/gauntlets/reasoning/validators.ts');
const promptBundle=await buildNodeRunner(root,'testing',resolve(root,'.artifacts/wp5-replay-prompt'),'src/benchmark/gauntlets/reasoning/execution.ts');
const{scoreGeneration}=await import(pathToFileURL(scoreBundle).href),{prompt}=await import(pathToFileURL(promptBundle).href),definition=read('gauntlets/advanced-reasoning/definition.json');
const all=loadArtifacts(root,'docs/benchmarks/runs'),planIds=new Set(study.conditions.flatMap(c=>c.plans.map(p=>p.id))),selected=all.filter(e=>planIds.has(e.artifact.plan?.id)),rows=[];
for(const{artifact:a,ref,sha256}of selected){
 assert.equal(a.benchmarkRevision,source);assert.equal(a.dependencies.arcanai,manifest.executionDependency);assert.equal(a.purpose,'discovery');
 const c=a.candidates[0];assert.equal(c.qualification.status,'discovery-only');assert.equal(c.qualification.canonical,false);
 const tests=new Map(a.tests.map(t=>[t.card.id,t]));let generations=0;
 assert.deepEqual(c.observations.flatMap(o=>o.generations??[]),c.generations);
 for(const o of c.observations){
  const t=tests.get(o.testId),m=population.strata.flatMap(s=>s.members).find(m=>m.testId===o.testId);assert.ok(t&&m);assert.equal(t.digest,m.definitionDigest);assert.equal(hash(t.card),m.definitionDigest);
  const f=t.card.input.fragments.find(x=>x.target.endsWith('/reference-fixtures.json')).value;
  assert.equal(hash(f),m.fixtureDigest);assert.deepEqual(o.result.fixture,f);
  for(const turn of o.result.turns){
   if(!turn.result)continue;
   assert.deepEqual(scoreGeneration(f,turn.result,turn.stage),turn.score,'Authoritative score replay');
  }
  for(const g of o.generations??[]){
   const expected=[{role:'system',content:definition.system},{role:'user',content:prompt(f)}];
   assert.deepEqual(g.request.messages,expected,'No oracle/scorer data in model-visible input');
   const spec={mode:a.settings.structuredOutput.mode,schema:a.settings.structuredOutput.schemas[o.testId+'@'+o.testRevision]};
   assert.deepEqual(g.request.structuredOutput,spec);assert.equal(g.request.maxNewTokens,a.budget);assert.equal(g.request.tools,undefined);
   if(g.result){const r=g.result;assert.deepEqual(r.invocation.messages,expected);assert.deepEqual(r.invocation.structuredOutput,spec);assert.equal(r.final,r.raw);assert.equal(r.final,r.providerResponse.text);assert.equal(r.contextUsage.allocated,a.externalRuntime.context);assert.equal(r.contextUsage.outputAllocation,a.budget);assert.ok(r.contextUsage.inputTokens+a.budget<=r.contextUsage.allocated);assert.equal(r.providerResponse.structuredOutput.mode,spec.mode);assert.deepEqual(r.providerResponse.structuredOutput.schema,spec.schema);assert.ok(!r.providerResponse.toolCalls?.length);}
   generations++;
  }
 }
 rows.push({artifact:ref,sha256,plan:a.plan.id,job:a.plan.executionJob,completion:c.completionStatus,cases:c.observations.length,generations,semanticScoreReplay:true,preparedInputsAndOutputContracts:true,originalProviderAnswers:true,contextFits:true});
}
const oldPaths=execFileSync('git',['ls-tree','-r','--name-only',manifest.baselineBml,'docs/benchmarks/runs'],{cwd:root,encoding:'utf8'}).trim().split('\n');
for(const p of oldPaths)assert.deepEqual(readFileSync(resolve(root,p)),execFileSync('git',['show',manifest.baselineBml+':'+p],{cwd:root,maxBuffer:32*1024*1024}),p+' historical mutation');
const old=JSON.parse(execFileSync('git',['show',manifest.baselineBml+':catalog/model-runtime-catalog.json'],{cwd:root,maxBuffer:32*1024*1024})),catalog=read('catalog/model-runtime-catalog.json'),profiles=new Map(catalog.profiles.map(p=>[p.id,p]));
for(const p of old.profiles){const now=profiles.get(p.id);assert.ok(now);assert.deepEqual(now.currentQualification,p.currentQualification);assert.deepEqual(now.evaluation,p.evaluation);}
assert.deepEqual(catalog.declaredModelsWithoutEvidence,old.declaredModelsWithoutEvidence);assert.deepEqual(catalog.activeScorerRevisions,old.activeScorerRevisions);
const projection=projectReliabilityStudy(root,'experiments/statistical-reliability/study.json',all);assert.deepEqual(catalog.reliability,[projection],'CLI and authoritative catalog use identical analysis');
const restoration=read(evidence+'/restoration.json');assert.ok(restoration.originalFilesRestored&&restoration.productionProcessesUnchanged&&restoration.experimentalStatesRestored);
console.log(JSON.stringify({frozenSourceRevision:source,frozenSourceSnapshotsVerified:true,selectedPlans:planIds.size,plannedJobs:manifest.plannedJobs,publishedArtifacts:rows.length,plannedGenerations:manifest.plannedGenerations,recordedGenerations:rows.reduce((n,r)=>n+r.generations,0),historicalRunFilesUnchanged:oldPaths.length,historicalRawJsonUnchanged:oldPaths.filter(p=>p.endsWith('.json')).length,historicalProfilesAndQualificationsUnchanged:old.profiles.length,newProfiles:catalog.profiles.length-old.profiles.length,catalogProjectionIdenticalToCli:true,serviceRestorationVerified:true,rows},null,2));
