/** Separately identified acceptance replay; never edits raw artifacts or the catalog. */
import {readFileSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import {buildNodeRunner} from '../../../../scripts/node-runner-build.mjs';
const root=process.cwd(), output='docs/benchmarks/verification/engineering-lab-review-2026-12-15';
const previous=JSON.parse(readFileSync('docs/benchmarks/verification/engineering-lab-mini-2026-12-15/acceptance-replay-summary.json','utf8'));
const bundle=await buildNodeRunner(root,'testing',path.join(root,'.artifacts/engineering-review'));
const {replayEngineeringArtifact}=await import(pathToFileURL(bundle).href);
const artifacts=[];
for(const [index,entry] of previous.artifacts.entries()){
 const replay=await replayEngineeringArtifact(JSON.parse(readFileSync(entry.artifact,'utf8')));
 const file=path.join(output,`review-replay-${index+1}.json`);
 writeFileSync(file,JSON.stringify(replay,null,2)+'\n');
 const item={artifact:entry.artifact,replay:file,matched:replay.outcomes.filter(o=>o.matched===true).length,unmeasured:replay.outcomes.filter(o=>o.matched===null).length,mismatches:replay.outcomes.filter(o=>o.matched===false).length,
 cleanupStatuses:[...new Set(replay.outcomes.flatMap(o=>(o.checks??[]).flatMap(c=>c.execution?[c.execution.cleanup?.status]:[])))]};
 artifacts.push(item);console.log(JSON.stringify(item));
}
const rawDiff=execFileSync('git',['diff','87ccfd1736a39ca9925e59362271831dbc30e647','--','docs/benchmarks/runs','catalog/model-runtime-catalog.json'],{encoding:'utf8'});
if(rawDiff)throw Error('Historical evidence/catalog changed');
for(const f of ['reference-manifest.json','verified-manifest.json','release-manifest.json']){
 const p='experiments/engineering-lab/'+f;
 if(!readFileSync(p).equals(execFileSync('git',['show','87ccfd1:'+p])))throw Error('Historical manifest changed');
}
writeFileSync(path.join(output,'review-summary.json'),JSON.stringify({revision:'wp7-review-verification-v1',sourceCommit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),modelInference:false,artifacts,
 historicalRawAndCatalogByteIdentical:true,historicalManifestsByteIdentical:true,interpretation:'Reproduced cooperative-process observations with corrected parsing and cleanup, not authenticated return provenance or retrospective cleanup verification.'},null,2)+'\n');
if(artifacts.some(a=>a.mismatches))process.exitCode=1;
