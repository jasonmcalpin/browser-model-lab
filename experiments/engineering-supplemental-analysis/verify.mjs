/** Cross-check exported supplemental observations against raw acceptance and allocations. */
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const root=new URL('../../',import.meta.url);
const read=file=>JSON.parse(readFileSync(new URL(file,root),'utf8'));
const reports=[
 'docs/benchmarks/engineering-supplemental-2026-12-16.results-v2.json',
 'docs/benchmarks/engineering-supplemental-gguf-2026-12-17.generated.json',
 'docs/benchmarks/engineering-supplemental-native-2026-12-17.generated.json'];
const results=[];
for(const file of reports){
 const report=read(file);const plans=new Set();let stageCount=0,requests=0,knownInput=0,knownOutput=0,rawComparisons=0;
 for(const condition of report.conditions){
  assert(!plans.has(condition.plan),'duplicate condition '+condition.plan);plans.add(condition.plan);
  assert.equal(condition.stages.length,9);
  const raw=condition.artifact?read(condition.artifact.path):null;
  const observation=raw?.candidates?.[0]?.observations?.find(o=>o.testId==='ENG-evolution'&&o.variant==='reference');
  const rawStages=observation?.result?.engineering?.stages??[];
  for(const stage of condition.stages){
   stageCount++;
   if(raw){const authoritative=rawStages.find(s=>s.id===stage.id);assert.equal(stage.passed,authoritative?.passed??null,condition.plan+'/'+stage.id);rawComparisons++;}
   if(stage.completionStatus.startsWith('unexecuted')||stage.completionStatus==='conditional-not-triggered')assert.equal(stage.passed,null);
   for(const request of stage.requests??[]){
    requests++;
    assert([4096,8192].includes(request.allocatedOutputTokens));
    assert.equal(request.allocatedContextTokens,32768);
    if(Number.isFinite(request.inputTokens)){knownInput++;assert(request.inputTokens>=0);assert(request.inputTokens+request.allocatedOutputTokens<=request.allocatedContextTokens);}
    if(Number.isFinite(request.preparedInputTokens))assert(request.preparedInputTokens+request.allocatedOutputTokens<=request.allocatedContextTokens);
    if(Number.isFinite(request.outputTokens)){knownOutput++;assert(request.outputTokens>=0);assert(request.outputTokens<=request.allocatedOutputTokens);}
   }
  }
 }
 if(file.includes('gguf')){assert.equal(report.coverage.primaryConditions,24);assert.equal(report.conditions.length,42);assert.equal(report.stageResults.length,378);assert.equal(new Set(report.conditions.filter(c=>c.artifact).map(c=>c.artifact.path)).size,report.conditions.filter(c=>c.artifact).length);}
 if(file.includes('supplemental-native')){assert.equal(report.coverage.primaryConditions,26);assert.equal(report.conditions.length,46);assert.equal(report.stageResults.length,414);const previous=read('docs/benchmarks/engineering-supplemental-gguf-2026-12-17.generated.json');for(const condition of previous.conditions)assert.deepEqual(report.conditions.find(c=>c.plan===condition.plan),condition,'Prior condition projection drift: '+condition.plan);}
 results.push({file,conditions:plans.size,stageCount,requests,knownInput,knownOutput,rawAcceptanceComparisons:rawComparisons,passed:true});
}
console.log(JSON.stringify({purpose:'Evidence/projection validation only; no rescoring or inference',reports:results},null,2));
