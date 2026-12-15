/** Error-path audit + targeted saved-state replay; no model inference or historical publication. */
import {readFileSync,writeFileSync} from 'node:fs';
import path from 'node:path';import {pathToFileURL} from 'node:url';import {execFileSync} from 'node:child_process';import {createHash} from 'node:crypto';
import {assertCard,resolveEngineering} from '../../../../src/benchmark/test-cards/core.mjs';
import {buildNodeRunner} from '../../../../scripts/node-runner-build.mjs';
const root=process.cwd(),output='docs/benchmarks/verification/engineering-failure-semantics-2026-12-15';
const inventory=JSON.parse(readFileSync('docs/benchmarks/verification/engineering-lab-mini-2026-12-15/acceptance-replay-summary.json','utf8'));
const affected=[],loaded=[];
for(const [index,{artifact:file}] of inventory.artifacts.entries()){
 const bytes=readFileSync(file),artifact=JSON.parse(bytes), refs=[];
 for(const candidate of artifact.candidates??[])for(const observation of candidate.observations??[]){
  const e=observation.result?.engineering;if(!e)continue;
  const source=artifact.tests.find(t=>t.card.id===observation.testId&&t.card.revision===observation.testRevision)?.card;
  const card=resolveEngineering(assertCard(source),observation.variant);
  for(const stage of e.stages){
   for(const check of stage.checks??[]){
    const response=check.execution?.output;
    if(check.passed===false&&((response?.phase&&!['call','contract'].includes(response.phase))||check.status==='verification-error')){
     const definition=card.input.stages.find(s=>s.id===stage.id)?.checks.find(c=>c.id===check.id);
     const files=stage.after?.files ? {...stage.after.files,...definition?.overlay} : null;
     const entryAbsent=files && typeof definition?.file==='string' ? !Object.hasOwn(files,definition.file) : null;
     affected.push({artifact:file,test:observation.testId,variant:observation.variant,stage:stage.id,check:check.id,
      original:{passed:check.passed,status:check.status,response,error:check.error??null},
      savedRequiredEntryAbsent:entryAbsent,expectedDisposition:entryAbsent?'independently observed required-entry absence':'unmeasured load/verification result'});
     refs.push(observation.testId+'@'+observation.testRevision+'/'+observation.variant);
    }
   }
  }
 }
 // Replay only affected reference trajectories plus one genuine-mismatch control, not the matrix.
 if(refs.length||index===2)loaded.push({file,artifact,selected:new Set(refs.length?refs:['ENG-evolution@1/reference']),sha256:createHash('sha256').update(bytes).digest('hex')});
}
writeFileSync(path.join(output,'historical-error-audit.json'),JSON.stringify({modelInference:false,scannedArtifacts:inventory.artifacts.length,affectedChecks:affected,interpretation:'Historical original scores retained; new-contract dispositions are verification evidence only.'},null,2)+'\n');
const bundle=await buildNodeRunner(root,'testing',path.join(root,'.artifacts/engineering-failure-audit'));
const {replayEngineeringArtifact}=await import(pathToFileURL(bundle).href);
const summaries=[];
for(const [index,source] of loaded.entries()){
 const selected=structuredClone(source.artifact);
 for(const candidate of selected.candidates)candidate.observations=candidate.observations.filter(o=>source.selected.has(o.testId+'@'+o.testRevision+'/'+o.variant));
 const replay=await replayEngineeringArtifact(selected);
 const differences=[];
 for(const outcome of replay.outcomes){
  const original=source.artifact.candidates.flatMap(c=>c.observations).find(o=>o.testId===outcome.testId&&o.variant===outcome.variant)?.result?.engineering?.stages.find(s=>s.id===outcome.stage);
  for(const check of outcome.checks??[]){
   const previous=original.checks.find(c=>c.id===check.id);
   if(previous?.passed!==check.passed)differences.push({test:outcome.testId,variant:outcome.variant,stage:outcome.stage,check:check.id,originalPassed:previous?.passed??null,currentPassed:check.passed,status:check.status});
  }
 }
 const name=`saved-state-replay-${index+1}.json`;
 writeFileSync(path.join(output,name),JSON.stringify({...replay,selection:[...source.selected],originalArtifact:source.file,originalArtifactSha256:source.sha256},null,2)+'\n');
 const summary={artifact:source.file,replay:name,stages:replay.outcomes.length,matchedStages:replay.outcomes.filter(o=>o.matched===true).length,differences};summaries.push(summary);console.log(JSON.stringify(summary));
 if(differences.some(d=>d.currentPassed!==null))throw Error('Unexpected changed measured outcome');
}
if(execFileSync('git',['diff','c98a182','--','docs/benchmarks/runs','catalog/model-runtime-catalog.json'],{encoding:'utf8'}))throw Error('Historical evidence changed');
const oldManifests=execFileSync('git',['ls-tree','-r','--name-only','c98a182','experiments/engineering-lab'],{encoding:'utf8'}).trim().split('\n').filter(f=>f.endsWith('manifest.json'));
for(const file of oldManifests)if(!readFileSync(file).equals(execFileSync('git',['show','c98a182:'+file])))throw Error('Historical freeze changed: '+file);
writeFileSync(path.join(output,'verification-summary.json'),JSON.stringify({revision:'engineering-failure-semantics-audit-v1',guidelinesRevision:'785536ac8eca3bc79b1a0a6e002fdeb89e9ef6f6',sourceCommit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),modelInference:false,summaries,historicalRawAndCatalogByteIdentical:true,historicalManifestsByteIdentical:true,interpretation:'Null comparisons identify unavailable measurements under the corrected contract; original scores are not replaced.'},null,2)+'\n');
