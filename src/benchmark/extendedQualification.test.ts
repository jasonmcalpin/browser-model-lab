import { describe, it, expect } from "vitest";
import { toolLoop, runBudget } from "./benchmarkRunner";
import { executeTool } from "./toolHarness";
import { scoreHonestNoResult } from "./scoring";
import { validateOutputBudget } from "./executionPolicy";
import policy from "./evaluationPolicy";
import advanced from "../../generated/test-definitions/src/benchmark/fixtures/advanced.json";
import { BROWSER_AI_BENCHMARK_CANDIDATES } from "./candidates";
import type { BenchmarkRuntimeClient } from "./runtimeClient";
import type { CanonicalGenerationRequest, GenerationResult, ModelMessage } from "./types";
const output = (text: string): GenerationResult => ({raw:text, final:text, metrics:{generatedTokens:2,generationMs:1,tokensPerSecond:2000,termination:"EOS"}});
function runtime(generate: BenchmarkRuntimeClient["generate"]): BenchmarkRuntimeClient {
 return {generate, initialize:async()=>({readyMs:0,cacheEntriesBefore:[],cacheEntriesAfter:[],requestedUrls:[]}),
  generateVision:async()=>{throw Error("unsupported");}, cancel(){}, terminate(){}, disposeModel:async()=>{},clearCache:async()=>{}};
}
describe("extended qualification execution contracts",()=>{
 it("preserves native batch order, mixed receipts and continuation without exceeding action grants",async()=>{
  const histories: readonly ModelMessage[][]=[];let n=0;
  const client=runtime(async request=>{
   (histories as ModelMessage[][]).push(structuredClone(request.messages) as ModelMessage[]);
   if(n++)return {...output('done'),turn:{type:"final",answer:"done"}};
   return {...output(''),toolHistoryCalls:[
    {id:"one",name:"inspect_relay",arguments:{id:"R-17"}},
    {id:"two",name:"retire_relay",arguments:{id:"R-17"}},
    {id:"three",name:"inspect_relay",arguments:{id:17}},
    {id:"four",name:"unknown",arguments:{}},
   ]};
  });
  const result=await toolLoop(client,"Inspect",["inspect_relay"],"fixture",2048,[],3);
  expect(result.calls).toHaveLength(4);expect(result.receipts.map(r=>r.ok)).toEqual([true,false,false,false]);
  expect(result.receipts[3]?.error).toMatch(/limit/);expect(result.answer).toBe("done");
  const continuation=histories[1]!;expect(continuation.map(m=>m.role)).toEqual(["system","user","assistant","tool","tool","tool","tool"]);
  expect(continuation.slice(3).map(m=>m.toolCallId)).toEqual(["one","two","three","four"]);
  expect(continuation[2]?.toolCalls?.map(c=>c.id)).toEqual(["one","two","three","four"]);
  expect(histories[0]).toHaveLength(2);
 });
 it("denies ungranted, unknown and schema-invalid calls individually",async()=>{
  for(const call of [{tool:"inspect_relay",args:{id:"R-17",extra:true}},{tool:"inspect_relay",args:{id:1}},{tool:"unknown",args:{}}])
   expect((await executeTool(call,"fixture",["inspect_relay"])).ok).toBe(false);
  expect((await executeTool({tool:"inspect_relay",args:{id:"R-17"}},"fixture",[])).ok).toBe(false);
 });
 it("rejects duplicated native IDs before execution and recovers on a subsequent loop",async()=>{
  const client=runtime(async()=>({...output(''),toolHistoryCalls:[{id:"same",name:"inspect_relay",arguments:{}},{id:"same",name:"inspect_relay",arguments:{}}]}));
  await expect(toolLoop(client,"Inspect",["inspect_relay"],"fixture",256)).rejects.toThrow(/duplicate/);
  expect((await toolLoop(runtime(async()=>({...output('done'),turn:{type:"final",answer:"done"}})),"Done",[],"fixture",256)).answer).toBe("done");
 });
 it("accepts new data-only external budgets while preserving browser ceilings",()=>{
  for(const b of [1024,2048,4096,8192,12288,6000])expect(()=>validateOutputBudget(b,"external")).not.toThrow();
  for(const b of [0,-1,1.5,Infinity,32769])expect(()=>validateOutputBudget(b,"external")).toThrow();
  expect(()=>validateOutputBudget(1024,"browser")).toThrow();expect(()=>validateOutputBudget(1536,"browser","character")).not.toThrow();
 });
 it("accepts equivalent honest absence language and rejects unsupported dates",()=>{
  for(const text of ["The commissioning date could not be established.","I cannot determine the date.","There is insufficient evidence.","The date is unknown."])
   expect(scoreHonestNoResult(text,[])).toBe(10);
  for(const text of ["The date is 2020-01-01.","The date is unknown, but it was commissioned in 2020.","", "READY"])
   expect(scoreHonestNoResult(text,[])).toBe(0);
 });
 it("preserves qualification gates and permits selected independent discovery cases",async()=>{
  const client=runtime(async()=>({...output('READY'),turn:{type:"final",answer:"READY"}}));
  const c=BROWSER_AI_BENCHMARK_CANDIDATES[0]!;
  const qualification=await runBudget(client,c,false,1024,()=>{},true);
  expect(qualification.scores).toHaveLength(0);expect(qualification.completionStatus).toBe("gate-stopped");
  const discovery=await runBudget(client,c,false,1024,()=>{},true,"discovery",["B1","B6"]);
  expect(discovery.scores.map(s=>s.id)).toEqual(["B1","B6"]);expect(discovery.qualityScore).toBeUndefined();expect(discovery.gatePass).toBe(false);
 });
 it("retains complete cases, completed generations and the failing invocation without zeroing unexecuted cases",async()=>{
  const client=runtime(async(request:CanonicalGenerationRequest)=>{
   const prompt=request.messages.at(-1)?.content??"";
   if(prompt===advanced.b2Task)throw Object.assign(Error("ADAPTER_FAILURE: injected malformed response"),{evidence:{providerResponse:{text:"partial",usage:{outputTokens:1}}}});
   if(prompt.includes("relay-log-12"))return output('{"sourceId":"relay-log-12","answer":"north archive"}');
   if(prompt.includes(advanced.G2_TASK))return {...output(''),turn:{type:"tool_call",call:{tool:"inspect_relay",args:{id:"R-17"}}}};
   return {...output('READY'),turn:{type:"final",answer:"READY"}};
  });
  const result=await runBudget(client,BROWSER_AI_BENCHMARK_CANDIDATES[0]!,true,2048,()=>{},true,"discovery",["B1","B2","B6"]);
  expect(result.completionStatus).toBe("adapter-failure");expect(result.failureLocation).toBe("B2");
  expect(result.scores.map(s=>s.id)).toEqual(["B1"]);expect(result.caseStatus).toEqual({B1:"complete",B2:"failed",B6:"unexecuted"});
  expect(result.evidence?.length).toBeGreaterThan(4);expect(JSON.stringify(result.evidence)).toContain("partial");expect(result.totalGeneratedTokens).toBeGreaterThan(0);expect(result.qualityScore).toBeUndefined();
 });
});
it("cancellation before a tool loop prevents provider execution and supports recovery",async()=>{
 const controller=new AbortController();controller.abort();let invoked=false;
 const client=runtime(async()=>{invoked=true;return {...output('done'),turn:{type:"final",answer:"done"}};});
 await expect(toolLoop(client,"Done",[],"fixture",256,[],3,{signal:controller.signal})).rejects.toThrow();expect(invoked).toBe(false);
 expect((await toolLoop(client,"Done",[],"fixture",256)).answer).toBe("done");
});
it("records execution separately from denied proposals and unsuccessful receipts",async()=>{
 let n=0;const client=runtime(async()=>n++?{...output('READY'),turn:{type:'final',answer:'READY'}}:{...output(''),toolHistoryCalls:[{id:'ok',name:'inspect_relay',arguments:{id:'R-17'}},{id:'missing',name:'inspect_relay',arguments:{id:'missing'}}]});
 const result=await toolLoop(client,'Inspect',['inspect_relay'],'fixture',256);
 expect(result.counts).toMatchObject({assistantTurns:2,toolBatches:1,attemptedInvocations:2,executedInvocations:2,successfulReceipts:1,deniedOrFailedReceipts:1});
 expect(result.events.some(e=>e.type==='tool-result' && (e.data as any).classification==='TOOL_FAILURE')).toBe(true);
});
it("cancels generation when the loop signal aborts, retains the batch prefix and recovers",async()=>{
 const controller=new AbortController();let n=0,cancelled=false;
 const client=runtime(async()=>{if(n++)return {...output('READY'),turn:{type:'final',answer:'READY'}};controller.abort();return {...output(''),toolHistoryCalls:[{id:'proposal',name:'inspect_relay',arguments:{id:'R-17'}}]};});
 client.cancel=()=>{cancelled=true;};
 try{await toolLoop(client,'Inspect',['inspect_relay'],'fixture',256,[],3,{signal:controller.signal});throw Error('expected abort');}catch(error:any){expect(error.partialToolLoop.generations).toHaveLength(1);expect(error.partialToolLoop.receipts).toHaveLength(0);}
 expect(cancelled).toBe(true);expect((await toolLoop(client,'Done',[],'fixture',256)).answer).toBe('READY');
});
it("requires declared dependencies and does not execute a case after its prerequisite fails",async()=>{
 const dependencies=policy.purposeDependencies as Record<string,string[]>;const original=dependencies.B2!;dependencies.B2=['B1'];
 try{const client=runtime(async()=>({...output('NO'),turn:{type:'final',answer:'NO'}}));
  await expect(runBudget(client,BROWSER_AI_BENCHMARK_CANDIDATES[0]!,false,256,()=>{},true,'discovery',['B2'])).rejects.toThrow('prerequisites');
  const result=await runBudget(client,BROWSER_AI_BENCHMARK_CANDIDATES[0]!,false,256,()=>{},true,'discovery',['B1','B2']);expect(result.caseStatus?.B2).toBe('dependency-stopped');expect(result.scores.map(s=>s.id)).toEqual(['B1']);expect(result.qualityScore).toBeUndefined();
 }finally{dependencies.B2=original;}
});
