#!/usr/bin/env node
// Recover only retained completed cases through the existing evaluator. No provider is imported.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {buildNodeRunner} from '../../scripts/node-runner-build.mjs';
import {loadModelCardInventory} from '../../scripts/model-card-inventory.mjs';
const root=process.cwd();
const [journal,profilePath,destination]=process.argv.slice(2);
if(!journal||!profilePath||!destination)throw new Error('Usage: recover-journal.mjs <journal.jsonl> <runtime-profile.json> <new-artifact.json>');
const bytes=fs.readFileSync(journal),events=bytes.toString().trim().split('\n').map(JSON.parse);
const start=events[0],ready=events.find(e=>e.event==='runtime-ready');
const completed=events.filter(e=>e.event==='case-complete');
if(!ready||!completed.length)throw new Error('No completed cases to recover');
const profile=JSON.parse(fs.readFileSync(profilePath));
if(createHash('sha256').update(JSON.stringify(profile)).digest('hex')!==start.runtimeProfileDigest)throw new Error('Runtime profile differs from journal');
const ids=new Set(completed.map(e=>e.fixtureId));
const generations=events.filter(e=>e.entry?.evidence?.event==='generation-complete'&&ids.has(e.entry.fixtureId)).map(e=>e.entry.evidence);
const bundle=await buildNodeRunner(root,start.cardsDir,path.join(root,'.artifacts/reasoning-recovery'),'src/benchmark/gauntlets/reasoning/artifact.ts');
const {runReasoningGauntlet}=await import(pathToFileURL(bundle));
let consumed=0;
const artifact=await runReasoningGauntlet({selection:{...start.reasoningSelection,cases:completed.map(e=>e.caseId)},purpose:start.purpose,budgets:[Number(start.budget)],
 candidates:loadModelCardInventory(root,start.cardsDir).cards.map(c=>c.candidate).filter(c=>c.id===start.candidate),
 machine:start.machine,benchmarkRevision:start.benchmarkRevision,externalRuntime:profile,progress:()=>{},
 clientFactory:()=>({initialize:async()=>ready.initialization,getProvenanceHistory:()=>ready.provenance??[],disposeModel:async()=>{},terminate:()=>{},cancel:()=>{},
 generate:async(request)=>{const retained=generations[consumed++];if(!retained||JSON.stringify(request)!==JSON.stringify(retained.request))throw new Error('HARNESS_FAILURE: recovery request differs from retained invocation');return structuredClone(retained.result);}})});
if(consumed!==generations.length)throw new Error('Recovery did not consume exactly the retained generations');
for(const o of artifact.candidates[0].reasoningGauntlet.observations){
 const retained=completed.find(e=>e.fixtureId===o.fixture.id);const beginning=events.find(e=>e.event==='case-start'&&e.fixtureId===o.fixture.id);
 // Keep original measured timings and trial events; replay time is not inference time.
 if(retained.trialSummary.medianScore!==o.trialSummary?.medianScore||retained.completionStatus!==o.completionStatus)throw new Error('Recovered scoring differs from journal');
 o.trialSummary=retained.trialSummary;
 if(beginning?.recordedAt&&retained.recordedAt)o.wallMs=Date.parse(retained.recordedAt)-Date.parse(beginning.recordedAt);else delete o.wallMs;
}
artifact.evidenceJournal={path:journal,publication:'recovered completed prefix; original append-only journal preserved'};
artifact.recoveryEvidence={sourceJournal:journal,sourceSha256:createHash('sha256').update(bytes).digest('hex'),originalSelection:start.reasoningSelection,
 completedCaseIds:completed.map(e=>e.caseId),interruptedCaseIds:events.filter(e=>e.event==='case-start'&&!ids.has(e.fixtureId)).map(e=>e.caseId),
 status:'partial evaluation after operator connection loss; completed cases only',recoveredAt:new Date().toISOString(),inferenceExecuted:false};
fs.writeFileSync(destination,JSON.stringify(artifact,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({destination,cases:completed.length,generations:consumed,inferenceExecuted:false}));
