// Provider-boundary reproduction only; no fixture, scorer or model execution.
import { writeFileSync } from 'node:fs';
import { openAICompatiblePlugin } from 'arcanai/plugins/openai-compatible';
const packets = [
  {choices:[{index:0,delta:{reasoning_content:'Reasoning evidence'},finish_reason:null}]},
  {choices:[{index:0,delta:{content:'READY'},finish_reason:null}]},
  {choices:[{index:0,delta:{},finish_reason:'stop'}],usage:{prompt_tokens:7,completion_tokens:5,completion_tokens_details:{reasoning_tokens:3}}},
];
const wire=packets.map(p=>'data: '+JSON.stringify(p)+'\n\n').join('')+'data: [DONE]\n\n';
const plugin=openAICompatiblePlugin({baseUrl:'http://127.0.0.1:8084/v1/',fetch:async()=>new Response(wire,{headers:{'Content-Type':'text/event-stream'}})});
const events=[];
for await (const event of plugin.stream({model:'fixture',messages:[{role:'user',content:'Return READY'}],options:{maxTokens:16},providerOptions:{}},{signal:new AbortController().signal,log:()=>{}})) events.push(event);
const reasoningForwarded=events.some(e=>e.type==='reasoning-delta');
const splitUsageForwarded=events.some(e=>e.usage?.reasoningTokens!==undefined);
if(reasoningForwarded||splitUsageForwarded)throw new Error('Pinned provider behavior changed; reassess this limitation');
writeFileSync(process.argv[2],JSON.stringify({owner:'ArcanAI openai-compatible provider',dependency:'315445676841d31142acb9de9e9e4aab5ab45014',classification:'ADAPTER measurement limitation; visible answer scoring remains available',packets,events,reasoningForwarded,splitUsageForwarded,correction:'None applied: approved dependency retained; baseline token split and reasoning TTFT remain unavailable'},null,2)+'\n',{flag:'wx'});
