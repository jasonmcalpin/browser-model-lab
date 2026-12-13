import {it,expect} from 'vitest';
import {runDiagnosticProbes} from './diagnosticProbes';
import {runProductionFitness} from './productionFitness';
import {runBudget} from './benchmarkRunner';
import diagnostic from '../../generated/test-definitions/src/benchmark/fixtures/diagnostic.json';
import advanced from '../../generated/test-definitions/src/benchmark/fixtures/advanced.json';
import {BROWSER_AI_BENCHMARK_CANDIDATES} from './candidates';
import type {GenerationResult} from './types';
import type {BenchmarkRuntimeClient} from './runtimeClient';
const generated=(final:string):GenerationResult=>({raw:final,final,metrics:{generatedTokens:2,generationMs:1,tokensPerSecond:2000,termination:'EOS'}});
it('retains completed diagnostic cases when a later diagnostic generation fails',async()=>{
 try{await runDiagnosticProbes(async request=>{
  if(request.messages.at(-1)?.content===diagnostic.prompts.ic2aTask)throw Error('ADAPTER_FAILURE: interrupted diagnostic');
  return generated(JSON.stringify(diagnostic.expected.ic1));
 });throw Error('expected failure');}catch(error:any){expect(error.completedCases?.map((c:any)=>c.id)).toEqual(['IC1']);}
});
it('retains completed production cases when the next case fails',async()=>{
 let n=0;try{await runProductionFitness(async()=>{if(n++)throw Error('RESOURCE_FAILURE: interrupted production');return generated('repair north owner unknown');});throw Error('expected failure');}
 catch(error:any){expect(error.completedCases?.map((c:any)=>c.id)).toEqual(['PF1']);expect(error.completedCases?.[0]?.score).toBe(10);}
});
it('retains completed trials inside a failing advanced case without assigning a case score',async()=>{
 let b1=0;
 const original=BROWSER_AI_BENCHMARK_CANDIDATES[0]!;
 const candidate={...original,compatibilityProfile:{...original.compatibilityProfile,profiles:{...original.compatibilityProfile.profiles,direct:{...original.compatibilityProfile.profiles.direct,doSample:true}}}};
 const client:BenchmarkRuntimeClient={initialize:async()=>({readyMs:0,cacheEntriesBefore:[],cacheEntriesAfter:[],requestedUrls:[]}),generateVision:async()=>{throw Error('unsupported');},cancel(){},terminate(){},clearCache:async()=>{},disposeModel:async()=>{},generate:async request=>{
  const prompt=request.messages.at(-1)?.content;
  if(prompt===advanced.b1Task && b1++===1)throw Error('ADAPTER_FAILURE: second trial');
  return {...generated('READY'),turn:{type:'final',answer:'READY'}};
 }};
 const result=await runBudget(client,candidate,false,256,()=>{},true,'discovery',['B1']);
 expect(result.status).toBe('failed');expect((result as any).partialTrials?.map((t:any)=>t.score)).toEqual([5]);expect(result.scores).toHaveLength(0);
});
it('keeps completed production scoring when an unscored character sample fails',async()=>{
 const {PRODUCTION_FITNESS_CASES}=await import('./productionFitness');
 const count=PRODUCTION_FITNESS_CASES.reduce((sum,c)=>sum+c.turns.length,0);let calls=0;
 const result=await runProductionFitness(async()=>{if(calls++===count)throw Error('RESOURCE_FAILURE: unscored sample');return generated('READY');});
 expect(result.cases).toHaveLength(12);expect((result as any).sampleFailures?.[0]?.id).toBe('PF11B');expect(result.score).toBeDefined();
});
it('preserves completed readiness trials and marks subsequent cases unexecuted after a readiness failure',async()=>{
 const {runCandidateBenchmark}=await import('./benchmarkRunner');const original=BROWSER_AI_BENCHMARK_CANDIDATES[0]!;
 const candidate={...original,compatibilityProfile:{...original.compatibilityProfile,profiles:{...original.compatibilityProfile.profiles,direct:{...original.compatibilityProfile.profiles.direct,doSample:true}}}};let ready=0;
 const client:BenchmarkRuntimeClient={initialize:async()=>({readyMs:0,cacheEntriesBefore:[],cacheEntriesAfter:[],requestedUrls:[]}),generateVision:async()=>{throw Error('unsupported');},cancel(){},terminate(){},clearCache:async()=>{},disposeModel:async()=>{},generate:async request=>{
  if(request.messages.at(-1)?.content===advanced.trialledTask && ready++===1)throw Error('ADAPTER_FAILURE: readiness second trial');
  return {...generated('READY'),turn:{type:'final',answer:'READY'}};
 }};
 const result=await runCandidateBenchmark(candidate,()=>{},{cold:false,vision:false,plan:{production:false,advanced:true,t1Only:false,t2Only:false,budgets:[256]},clientFactory:()=>client});
 expect(result.partialEvaluations?.find(e=>e.phase==='G1')?.completedTrials).toHaveLength(1);expect(result.advancedAgent.budgets['256']?.caseStatus?.B1).toBe('unexecuted');expect(result.validity).toBe('RUNTIME_BLOCKED');
});
