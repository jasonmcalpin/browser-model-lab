/** Reproducible projections only. Raw collections and durable journal prefixes remain authoritative. */
import {readFileSync,readdirSync,existsSync,writeFileSync,openSync,readSync,closeSync} from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {engineeringProjection} from '../../scripts/engineering-evidence.mjs';
import {checkEngineeringCampaign} from '../../scripts/engineering-campaign.mjs';
const root=path.resolve(import.meta.dirname,'../..');
const base='experiments/engineering-supplemental';
const evidence='docs/benchmarks/verification/engineering-supplemental-2026-12-16';
const output='docs/benchmarks/engineering-supplemental-2026-12-16.generated';
const read=f=>JSON.parse(readFileSync(path.join(root,f),'utf8'));
const campaign=read(base+'/campaign.json'),inventory=read(base+'/inventory.json');
if(existsSync(path.join(root,base+'/manifest.json')))checkEngineeringCampaign(root,base+'/manifest.json');
const operations=existsSync(path.join(root,evidence+'/operations.json'))?read(evidence+'/operations.json'):null;
const ids=new Set(campaign.groups.flatMap(g=>g.plans)),artifacts=new Map(),journals=new Map();
const digest=f=>createHash('sha256').update(readFileSync(path.join(root,f))).digest('hex');
for(const f of readdirSync(path.join(root,'docs/benchmarks/runs')).sort()) {
 const file='docs/benchmarks/runs/'+f;
 if(f.startsWith('test-collection-')&&f.endsWith('.json')) {
  const data=read(file);if(!ids.has(data.plan?.id))continue;
  if(artifacts.has(data.plan.id))throw Error('Ambiguous multiple artifacts for frozen single trial: '+data.plan.id);
  artifacts.set(data.plan.id,{file,data,digest:digest(file)});
 }
 if(f.startsWith('test-collection-')&&f.endsWith('.jsonl')) {
  const fd=openSync(path.join(root,file),'r'),b=Buffer.alloc(2*1024*1024);let n;
  try{n=readSync(fd,b,0,b.length,0);}finally{closeSync(fd);}
  const first=b.subarray(0,n).toString().split('\n')[0];let header;
  try{header=JSON.parse(first);}catch{continue;}
  if(!ids.has(header.plan?.id))continue;
  const entries=[],lines=readFileSync(path.join(root,file),'utf8').split('\n');let prefixFailure=null;
  for(let i=0;i<lines.length;i++) {
   if(!lines[i]&&i===lines.length-1)break;
   try{entries.push(JSON.parse(lines[i]));}catch(e){prefixFailure={line:i+1,message:String(e)};break;}
  }
  if(journals.has(header.plan.id))throw Error('Ambiguous multiple journals for single trial: '+header.plan.id);
  journals.set(header.plan.id,{file,digest:digest(file),entries,prefixFailure});
 }
}
const number=x=>Number.isFinite(x)?x:null;
const extrema=(xs,fn)=>{const values=xs.filter(Number.isFinite);return values.length?fn(...values):null;};
const kb=(text,key)=>{const m=text?.match(new RegExp('^'+key+':\\s+(\\d+)','m'));return m?Number(m[1])*1024:null;};
const telemetry=new Map(),telemetrySources=new Map(),telemetryFailures=new Map();
for(const g of campaign.groups) {
 let file=evidence+'/telemetry-'+g.key+'.jsonl';
 if(!existsSync(path.join(root,file))&&existsSync(path.join(root,file+'.gz')))file+='.gz';
 const samples=[];
 if(existsSync(path.join(root,file))) {
  telemetrySources.set(g.key,file);
  const bytes=readFileSync(path.join(root,file)),text=file.endsWith('.gz')?gunzipSync(bytes).toString():bytes.toString();
  for(const [i,line] of text.split('\n').entries()) {
   if(!line)continue;
   try{samples.push(JSON.parse(line));}catch(error){telemetryFailures.set(g.key,{line:i+1,message:String(error),disposition:'complete prefix retained'});break;}
  }
 }
 telemetry.set(g.key,samples);
}
function resources(samples,start,end) {
 const selected=samples.filter(s=>(!start||Date.parse(s.time)>=start)&&(!end||Date.parse(s.time)<=end));
 const unitRows=selected.flatMap(s=>Object.values(s.units??{}));
 return {scope:'Two-second samples; job cgroup includes loader/runner descendants; model unit separate. Host/GPU are shared with production. Lifetime high-water values are not stage-exclusive peaks.',
  samples:selected.length,
  minimumHostAvailableBytes:extrema(selected.map(s=>kb(s.meminfo,'MemAvailable')),Math.min),
  maximumObservedUnitMemoryCurrentBytes:extrema(unitRows.map(u=>number(Number.parseInt(u.cgroup?.['memory.current']))),Math.max),
  maximumObservedUnitLifetimeMemoryPeakBytes:extrema(unitRows.map(u=>number(Number.parseInt(u.cgroup?.['memory.peak']))),Math.max),
  maximumObservedProcessLifetimeHighWaterBytes:extrema(unitRows.flatMap(u=>Object.values(u.processes??{})).map(p=>kb(p.status,'VmHWM')),Math.max),
  maximumHostSwapBytes:extrema(selected.map(s=>{const a=kb(s.meminfo,'SwapTotal'),b=kb(s.meminfo,'SwapFree');return a===null||b===null?null:a-b;}),Math.max),
  maximumSensorMilliC:extrema(selected.flatMap(s=>Object.values(s.thermal??{})),Math.max),
  gpuGlobalSampleSource:selected.length?'raw telemetry retains GPU counters and sensor identities':null,
  sandboxPeakMemoryBytes:null,energyJoules:null};
}
function requests(stage,budget,context,generationEvidence) {
 const completed=(stage?.loop?.generations??[]).map(g=>({completed:true,inputTokens:number(g.providerResponse?.usage?.inputTokens),
  preparedInputTokens:number(g.contextUsage?.inputTokens??g.metrics?.inputTokens),
  outputTokens:number(g.providerResponse?.usage?.outputTokens??g.metrics?.generatedTokens),
  reasoningTokens:number(g.providerResponse?.usage?.reasoningTokens),
  allocatedOutputTokens:g.contextUsage?.outputAllocation??g.invocation?.settings?.maxNewTokens??budget,
  allocatedContextTokens:g.contextUsage?.allocated??context,
  runtimeMs:number(g.metrics?.generationMs),requestInclusiveMs:number(g.metrics?.requestInclusiveMs),
  preflightMs:number(g.metrics?.preflightMs),termination:g.metrics?.termination??null}));
 const failures=generationEvidence.filter(g=>g.failure);
 if(stage?.failure&&failures.length===1) {
  const failed=failures[0],e=failed.failure.evidence??{};
  completed.push({completed:false,inputTokens:number(e.providerResponse?.usage?.inputTokens),preparedInputTokens:number(e.contextUsage?.inputTokens),
   outputTokens:number(e.providerResponse?.usage?.outputTokens),reasoningTokens:number(e.providerResponse?.usage?.reasoningTokens),
   allocatedOutputTokens:e.contextUsage?.outputAllocation??failed.request?.maxNewTokens??budget,allocatedContextTokens:e.contextUsage?.allocated??context,
   runtimeMs:number(e.providerResponse?.timings?.provider?.outputGenerationMs),requestInclusiveMs:number(e.requestInclusiveMs),preflightMs:number(e.preflightMs),termination:e.providerResponse?.status??null});
 }
 return completed;
}
const stageIds=read('test-cards/builtin/engineering/ENG-evolution.json').input.stages.map(s=>s.id),conditions=[];
for(const group of campaign.groups)for(const planId of group.plans) {
 const plan=read('plans/'+planId+'.json'),card=read(group.card).candidate,artifact=artifacts.get(planId),journal=journals.get(planId);
 const candidate=artifact?.data.candidates?.[0],observation=candidate?.observations?.find(o=>o.testId==='ENG-evolution'&&o.variant==='reference');
 const raw=observation?.result?.engineering;
 const retainedStages=raw?.stages??journal?.entries.filter(e=>e.event==='engineering-stage').map(e=>e.stage)??[];
 const projected=raw?engineeringProjection(observation.result,observation.generations??[]):retainedStages.length?engineeringProjection({engineering:{stages:retainedStages}},[]):null;
 const operation=operations?.configurations.find(c=>c.key===group.key),execution=operation?.plans.find(p=>p.plan===planId),conditional=group.fallbackPlans.includes(planId);
 const disposition=operation?.fallbackDecisions.find(d=>d.fallbackPlan===planId);
 const stages=stageIds.map(id=>{
  const s=retainedStages.find(s=>s.id===id),p=projected?.stages.find(s=>s.id===id);
  const completion=s?.completionStatus??(conditional&&!execution?'conditional-not-triggered':candidate?.completionStatus==='initialization-failure'?'unexecuted-initialization-failure':execution?'unmeasured-no-stage-record':'unexecuted');
  const start=s?.startedAt?Date.parse(s.startedAt):null,end=start!==null&&Number.isFinite(s.wallMs)?start+s.wallMs:null;
  return {id,completionStatus:completion,passed:s?.passed??null,
   dimensions:p?.dimensions??null,failure:s?.failure??null,checks:s?.checks??null,
   allocatedOutputTokens:plan.matrix.maxNewTokens[0],allocatedContextTokens:group.context,
   elapsedMs:number(s?.wallMs),acceptanceMs:number(s?.acceptanceMs),requests:requests(s,plan.matrix.maxNewTokens[0],group.context,observation?.generations??journal?.entries.filter(e=>e.event==='generation-failed')??[]),
   costs:p?.costs??null,resources:start!==null&&end!==null?resources(telemetry.get(group.key),start,end):null,
   beforeDigest:s?.before?.digest??null,afterDigest:s?.after?.digest??null,changes:p?.changes??null};
 });
 const attempted=stages.filter(s=>!s.completionStatus.startsWith('unexecuted')&&s.completionStatus!=='conditional-not-triggered'&&s.completionStatus!=='unmeasured-no-stage-record');
 conditions.push({plan:planId,campaignRevision:campaign.revision,condition:conditional?'conditional-output4096':'primary-output8192',
  group:group.key,runtime:group.runtime,model:card.id,modelId:card.modelId,revision:card.revision,quantization:card.dtype,
  guidance:plan.tests.guidance.endsWith('/none.json')?'none':'selected-skills',
  allocatedOutputTokens:plan.matrix.maxNewTokens[0],allocatedContextTokens:group.context,reasoningEnabled:false,
  completionStatus:observation?.completionStatus??candidate?.completionStatus??(conditional&&!execution?'conditional-not-triggered':execution?'partial-evidence-only':'unexecuted'),
  artifact:artifact?{path:artifact.file,sha256:artifact.digest}:null,
  journal:journal?{path:journal.file,sha256:journal.digest,completeEntries:journal.entries.length,malformedPrefix:journal.prefixFailure}:null,
  journalGenerationsWithoutCompleteArtifact:artifact?null:journal?.entries.filter(e=>e.event==='generation-complete'||e.event==='generation-failed')??null,
  initialization:candidate?.initialization??null,initializationFailure:candidate?.failure??null,
  operationalFailure:operation?.failure??null,execution:execution??null,fallbackDisposition:disposition??null,
  passedStages:attempted.length?stages.filter(s=>s.passed===true).length:null,attemptedStages:attempted.length,
  unexecutedStages:stages.filter(s=>s.completionStatus.startsWith('unexecuted')||s.completionStatus==='conditional-not-triggered').length,
  unmeasuredStages:stages.filter(s=>s.passed===null).length,allStagePassFraction:stages.every(s=>s.passed!==null)?stages.filter(s=>s.passed===true).length/stages.length:null,
  cumulative:projected?.cumulative??null,stages});
}
const result={schemaVersion:1,campaignRevision:campaign.revision,
 manifest:existsSync(path.join(root,base+'/manifest.json'))?{path:base+'/manifest.json',sha256:digest(base+'/manifest.json')}:null,
 authority:'Raw artifacts/journals; this is a projection, never rescoring or replacement of historical observations.',
 interpretation:'One embedded project, correlated stages, one fixed-order trial per condition. No population intervals, causal skill effects or cross-quantization equivalence claims.',
 primaryConditions:conditions.filter(c=>c.condition==='primary-output8192').length,conditions,
 excludedOrUnavailable:inventory.excludedOrUnavailable.map(e=>({...e,passed:null,stages:stageIds.map(id=>({id,passed:null,completionStatus:'unsupported-or-unavailable',inputTokens:null,outputTokens:null,elapsedMs:null}))})),
 resourceGroups:campaign.groups.map(g=>({key:g.key,...resources(telemetry.get(g.key)),source:telemetrySources.get(g.key)??null,prefixFailure:telemetryFailures.get(g.key)??null})),
 cleanup:operations?.cleanup??null,operationsComplete:Boolean(operations?.finishedAt)};
const primary=conditions.filter(c=>c.condition==='primary-output8192'||c.execution);
const lines=['# Supplemental engineering laboratory campaign','',
 'Corrected v3 cooperative-call acceptance and affirmative Linux isolation. Primary requests reserve 8,192 output tokens within 32,768 context where supported, with reasoning disabled. Conditional 4,096-output conditions remain separate. No input truncation or historical rescoring.','',
 '| Model / runtime | Guidance | Output budget | Passed / attempted stages | Unmeasured stages | Input tokens | Output tokens |',
 '| --- | --- | --- | --- | --- | --- | --- |'];
for(const c of primary)lines.push(`| ${c.group} | ${c.guidance} | ${c.allocatedOutputTokens} | ${c.passedStages??'unavailable'} / ${c.attemptedStages} | ${c.unmeasuredStages} | ${c.cumulative?.costs?.inputTokens??'unavailable'} | ${c.cumulative?.costs?.outputTokens??'unavailable'} |`);
lines.push('','Completed stages may contain measured failures; partial, unmeasured and unexecuted outcomes remain distinct. Complete-request usage is retained separately from unavailable totals. Per-request allocations are ceilings, not consumption. Download/loading time and shared system/GPU measurements are not model-exclusive costs.','',
 '## Excluded or unavailable','',...inventory.excludedOrUnavailable.map(e=>`- **${e.key}**: ${e.reason}`),'',
 '## Evidence limits','',result.interpretation,'',
 'Unexecuted fallback stages mean the predeclared trigger was not established; they are excluded from primary coverage. Initialization failures are runtime compatibility observations, not nine demonstrated model-quality failures. A missing measurement is null. File/digest checks are host observations; call checks retain the cooperative-process integrity limitation.','',
 `Machine-readable stage/request data: [JSON](${path.basename(output)}.json). Primary-stage overview: [SVG](${path.basename(output)}.svg).`,'');
const escape=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const width=1080,height=150+primary.length*30;
const svg=[`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="title desc">`,
 '<title id="title">Supplemental engineering stages under corrected v3 acceptance</title>',
 '<desc id="desc">Each row is one model/runtime/guidance condition. Green means passed, red measured stage failure, amber unmeasured or partial, grey unexecuted. Stages in one project are correlated.</desc>',
 `<rect width="${width}" height="${height}" fill="#fff"/>`,
 '<g font-family="system-ui,sans-serif" font-size="12" fill="#17212b">',
 '<text x="20" y="25" font-size="18">Supplemental engineering laboratory — stage outcomes</text>',
 '<text x="20" y="48">Node ONNX/WebGPU and separate external Qwen references · reasoning off · one correlated project</text>',
 '<text x="20" y="70">Green: pass · red: measured failure · amber: partial/unmeasured · grey: unexecuted</text>'];
stageIds.forEach((id,i)=>svg.push(`<text x="${590+i*48}" y="102">S${i+1}</text>`));
primary.forEach((c,row)=>{const y=112+row*30;svg.push(`<text x="20" y="${y+17}">${escape(c.group)} / ${escape(c.guidance)} / ${c.allocatedOutputTokens}</text>`);c.stages.forEach((s,col)=>{const unexecuted=s.completionStatus.startsWith('unexecuted')||s.completionStatus==='conditional-not-triggered';const fill=unexecuted?'#e4e7eb':s.passed===true?'#29865f':s.passed===false?'#b74848':'#d5a13d';svg.push(`<rect x="${584+col*48}" y="${y}" width="35" height="23" rx="3" fill="${fill}"><title>${escape(s.id+': '+s.completionStatus+'; passed='+s.passed)}</title></rect>`);});});
svg.push('</g></svg>','');
for(const [suffix,content] of [['json',JSON.stringify(result,null,2)+'\n'],['md',lines.join('\n')],['svg',svg.join('\n')]]) {
 const file=path.join(root,output+'.'+suffix);
 if(process.argv.includes('--check')){if(!existsSync(file)||readFileSync(file,'utf8')!==content)throw Error('Stale supplemental projection: '+file);}
 else writeFileSync(file,content);
}
console.log(JSON.stringify({conditions:conditions.length,primary:result.primaryConditions,artifacts:artifacts.size,operationsComplete:result.operationsComplete}));
