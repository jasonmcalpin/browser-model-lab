/** Owned, unlaunched lease fixture: verifies the Node entry refuses before model selection. */
import {mkdir,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';import path from 'node:path';import {randomUUID} from 'node:crypto';import {pathToFileURL} from 'node:url';
import {buildNodeRunner} from '../../../../scripts/node-runner-build.mjs';
const root=process.cwd(), output='docs/benchmarks/verification/engineering-lab-review-2026-12-15';
const bundle=await buildNodeRunner(root,'testing',path.join(root,'.artifacts/engineering-review-entry'));
const {runNodeTestCollection}=await import(pathToFileURL(bundle).href);
const gate=path.join(tmpdir(),'bml-engineering-isolation-'+process.getuid());
const identity=randomUUID(), file=path.join(gate,'review-sentinel.json');
await mkdir(gate,{mode:0o700});
const options={cards:[],candidate:'all',selection:{cards:[]},budget:512,purpose:'diagnostic'};
let blocked;
try {
 await writeFile(file,JSON.stringify({identity,unlaunched:true}),{flag:'wx'});
 blocked=await runNodeTestCollection(options).then(()=>{throw Error('Gate bypassed')},e=>String(e));
 if(!blocked.includes('sandbox cleanup/ownership unresolved'))throw Error(blocked);
} finally {
 // Only this helper's known unlaunched sentinel may be removed, never an unknown real lease.
 if(JSON.parse(await readFile(file,'utf8')).identity!==identity)throw Error('Sentinel ownership changed');
 await rm(gate,{recursive:true});
}
const next=await runNodeTestCollection(options).then(()=>'',e=>String(e));
if(!next.includes('No selected model'))throw Error('Entry did not resume ordinary validation: '+next);
await writeFile(path.join(output,'collection-gate-verification.json'),JSON.stringify({modelInference:false,unitLaunched:false,blockedBeforeModelSelection:true,subsequentOrdinaryValidation:true,fixture:'owned unlaunched lease sentinel',blocked,next},null,2)+'\n');
