import {readFileSync} from 'node:fs';
import {beforeEach,expect,it,vi} from 'vitest';
import {transformersJsPlugin} from 'arcanai/plugins/transformersjs';
import {NodeBenchmarkRuntimeClient} from './nodeRuntimeClient';
import type {BrowserModelCandidate} from './types';
const state=vi.hoisted(()=>({runtime:undefined as any,input:16,reportedInput:16,calls:0,fail:false}));
vi.mock('./modelRuntime',()=>({createModelRuntime:async()=>state.runtime}));
const base=JSON.parse(readFileSync(new URL('../../testing/010-qwen3-0.6b-q4f16-control.json',import.meta.url),'utf8')).candidate as BrowserModelCandidate;
function candidate(contextTokens?:number):BrowserModelCandidate {
 const c=structuredClone(base);
 return {...c,compatibilityProfile:{...c.compatibilityProfile,runtime:{...c.compatibilityProfile.runtime,...(contextTokens?{contextTokens}:{})}}};
}
beforeEach(()=>{
 state.input=16;state.reportedInput=16;state.calls=0;state.fail=false;
 const provider={contextTokens:32768,async generate(_messages:unknown,options:Record<string,any>){state.calls++;if(state.fail){state.fail=false;throw Error('model failure');}options.streamer.onToken();options.streamer.onText('done');return {inputTokens:state.reportedInput,outputTokens:1};}};
 state.runtime={tokenizer:{},templateSource:'fixture',stoppingCriteria:{interrupt(){},reset(){}},renderPrompt:()=> 'fixture',countPreparedInput:async()=>state.input,observe(){},async dispose(){},generate:provider.generate,
 plugin:transformersJsPlugin({runtime:provider,createStreamer:callbacks=>callbacks})};
});
const request={messages:[{role:'user' as const,content:'complete'}],maxNewTokens:8192,workload:'tool' as const};
it('retains exact Node input/output usage and rejects overflow before dispatch, then recovers',async()=>{
 const client=new NodeBenchmarkRuntimeClient();await client.initialize(candidate(32768));
 const result=await client.generate(request);
 expect(result.contextUsage).toMatchObject({allocated:32768,inputTokens:16,outputAllocation:8192,outputTokens:1,totalConsumed:17});
 expect((result.providerResponse as any).usage).toEqual({inputTokens:16,outputTokens:1});
 state.input=30000;const calls=state.calls;await expect(client.generate(request)).rejects.toThrow(/exceed Node context/);expect(state.calls).toBe(calls);
 state.input=16;await expect(client.generate(request)).resolves.toHaveProperty('raw','done');
 state.fail=true;await expect(client.generate(request)).rejects.toThrow(/model failure/);await expect(client.generate(request)).resolves.toHaveProperty('raw','done');
 state.reportedInput=17;await expect(client.generate(request)).rejects.toThrow(/usage disagrees/);state.reportedInput=16;await expect(client.generate(request)).resolves.toHaveProperty('raw','done');
 await client.disposeModel();expect(client.countPreparedInput).toBeUndefined();
});
it('keeps legacy output limits and does not expose an unsupported exact counter',async()=>{
 delete state.runtime.countPreparedInput;
 const client=new NodeBenchmarkRuntimeClient();await client.initialize(candidate());
 expect(client.countPreparedInput).toBeUndefined();await expect(client.generate(request)).rejects.toThrow(/strict context allocation/);expect(state.calls).toBe(0);await client.disposeModel();
});
