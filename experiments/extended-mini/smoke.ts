// Limited live verification through the existing BML execution path; never scored.
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {ExternalBenchmarkRuntimeClient} from '../../src/benchmark/externalRuntimeClient';
import {parseBrowserModelCard} from '../../src/benchmark/modelCards';
import {toolLoop} from '../../src/benchmark/benchmarkRunner';
const [cardPath,profilePath,output]=process.argv.slice(2);
const candidate=parseBrowserModelCard(JSON.parse(readFileSync(cardPath!,'utf8'))).candidate;
const client=new ExternalBenchmarkRuntimeClient(JSON.parse(readFileSync(profilePath!,'utf8')));
const evidence:any={qualification:false,startedAt:new Date().toISOString(),dependency:JSON.parse(readFileSync('package.json','utf8')).dependencies.arcanai};
try{
 evidence.readiness=await client.initialize(candidate);
 evidence.loop=await toolLoop(client,'Issue two separate inspect_relay calls in your next assistant response, one for R-17 and one for R-22. After both receipts, finish with a concise account of the reported results.',['inspect_relay'],'fixture',1024);
 const native=evidence.loop.generations.flatMap((g:any)=>g.toolHistoryCalls??[]);
 evidence.nativeBatchObserved=evidence.loop.generations.some((g:any)=>(g.toolHistoryCalls?.length??0)>1);
 evidence.reasoningObserved=evidence.loop.generations.some((g:any)=>Boolean(g.providerResponse?.reasoning));
 evidence.after=await client.generate({messages:[{role:'user',content:'Return exactly READY'}],maxNewTokens:256,workload:'direct'});
 assert.ok(evidence.nativeBatchObserved,'live native batch not observed');assert.ok(evidence.reasoningObserved,'live reasoning events not observed');
 assert.equal(new Set(native.map((c:any)=>c.id)).size,native.length);
 assert.equal(evidence.loop.receipts.length,native.length);assert.ok(evidence.loop.answer!==undefined,'batch did not reach terminal reply');
 assert.equal(evidence.after.final.trim(),'READY');evidence.status='verified';evidence.provenance=client.getProvenance();
}catch(error){evidence.status='failed';evidence.error=String(error);process.exitCode=1;}
finally{await client.disposeModel();evidence.finishedAt=new Date().toISOString();writeFileSync(output!,JSON.stringify(evidence,null,2)+'\n',{flag:'wx'});}
