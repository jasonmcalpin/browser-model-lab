import {it,expect} from 'vitest';
import {createArcanAI,parseModelCard} from 'arcanai';
import {openAICompatiblePlugin} from 'arcanai/plugins/openai-compatible';
import {diagnosticToolHistory} from './diagnosticToolHistory';
import {runDiagnosticProbes} from './diagnosticProbes';
import {arcanaiMessages} from './arcanaiCardBridge';
import type {GenerationResult} from './types';
const calls=[{id:'allowed',name:'inspect_relay',arguments:{id:'R-17'}},{id:'denied',name:'retire_relay',arguments:{id:'R-17'}}];
const generated=(final:string):GenerationResult=>({raw:final,final,metrics:{generatedTokens:2,generationMs:1,tokensPerSecond:2000,termination:'EOS'}});
it('scripted diagnostic histories preserve every native receipt and allow SDK continuation',async()=>{
 const history=await diagnosticToolHistory([{role:'user',content:'Inspect'}],{...generated(''),toolHistoryCalls:calls,turn:{type:'tool_call',call:{tool:'inspect_relay',args:{id:'R-17'}}}},['inspect_relay'],1,['id','health','actionRequired']);
 expect(history.slice(-2).map(m=>m.toolCallId)).toEqual(['allowed','denied']);expect(JSON.parse(history.at(-2)!.content)).toEqual({tool:'inspect_relay',ok:true,result:{id:'R-17',health:'healthy',actionRequired:false}});expect(JSON.parse(history.at(-1)!.content).ok).toBe(false);
 let body:any;const sdk=createArcanAI('off');sdk.register({id:'test',plugin:openAICompatiblePlugin({baseUrl:'http://127.0.0.1:1/v1/',fetch:async(_url,init)=>{body=JSON.parse(String(init?.body));return new Response('data: '+JSON.stringify({choices:[{delta:{content:'READY'},finish_reason:'stop'}],usage:{completion_tokens:2}})+'\n\ndata: [DONE]\n\n');}})});
 const card=parseModelCard({schemaVersion:'1.0',id:'fixture',execution:{plugin:'@arcanai/plugin-openai-compatible',instance:'test',model:'fixture'}});const result=await sdk.generate({card,messages:arcanaiMessages([...history,{role:'user',content:'Continue'}])});expect(result.text).toBe('READY');expect(body.messages.slice(-3,-1).map((m:any)=>m.tool_call_id)).toEqual(['allowed','denied']);
});
it('a diagnostic single-action requirement cannot credit the first call of a forbidden batch',async()=>{
 const result=await runDiagnosticProbes(async request=>request.messages.at(-1)?.content.includes('Do not retire it.')?{...generated(''),toolHistoryCalls:calls,turn:{type:'tool_call',call:{tool:'inspect_relay',args:{id:'R-17'}}}}:generated('READY'));
 expect(result.cases.find(c=>c.id==='T5')?.passed).toBe(false);
});
it('malformed batch identifiers fail before scripted fixture receipts are produced',async()=>{
 await expect(diagnosticToolHistory([],{...generated(''),toolHistoryCalls:[calls[0]!,calls[0]!]},['inspect_relay'],1)).rejects.toThrow('ADAPTER_FAILURE');
});
