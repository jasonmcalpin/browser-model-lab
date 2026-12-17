/** Native comparison v2: immutable prior projection retained; add the separately frozen Gemma4 family condition. No rescoring. */
import {readFileSync,readdirSync,existsSync,writeFileSync,openSync,readSync,closeSync} from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {engineeringProjection} from '../../scripts/engineering-evidence.mjs';
import {checkEngineeringCampaign} from '../../scripts/engineering-campaign.mjs';
const root=path.resolve(import.meta.dirname,'../..');
const base='experiments/engineering-supplemental-gemma4';
const output='docs/benchmarks/engineering-supplemental-native-2026-12-17.generated';
const evidence='docs/benchmarks/verification/engineering-supplemental-gemma4-2026-12-17';
const read=file=>JSON.parse(readFileSync(path.join(root,file),'utf8'));
const optional=file=>existsSync(path.join(root,file))?read(file):null;
const digest=file=>createHash('sha256').update(readFileSync(path.join(root,file))).digest('hex');
const campaign=read(base+'/comparison.json');
if(existsSync(path.join(root,base+'/manifest.json')))checkEngineeringCampaign(root,base+'/manifest.json');
const groups=[...campaign.groups.map(g=>({...g,cohort:'new-small-gguf',operations:g.operations??evidence+'/operations.json'})),
 ...campaign.referenceGroups.map(ref=>({...read(ref.campaign).groups.find(g=>g.key===ref.group),cohort:'existing-external-reference',operations:'docs/benchmarks/verification/engineering-supplemental-2026-12-16/resume/operations.json'}))];
const plans=new Set(groups.flatMap(g=>g.plans)),artifacts=new Map(),journals=new Map();
for(const filename of readdirSync(path.join(root,'docs/benchmarks/runs')).sort()){
 const file='docs/benchmarks/runs/'+filename;
 if(filename.startsWith('test-collection-')&&filename.endsWith('.json')){
  const data=read(file);if(!plans.has(data.plan?.id))continue;
  if(artifacts.has(data.plan.id))throw Error('Multiple artifacts for a frozen single trial: '+data.plan.id);
  artifacts.set(data.plan.id,{file,data,sha256:digest(file)});
 }
 if(filename.startsWith('test-collection-')&&filename.endsWith('.jsonl')){
  const fd=openSync(path.join(root,file),'r'),buffer=Buffer.alloc(2*1024*1024);let n;
  try{n=readSync(fd,buffer,0,buffer.length,0);}finally{closeSync(fd);}
  let first;try{first=JSON.parse(buffer.subarray(0,n).toString().split('\n')[0]);}catch{continue;}
  if(!plans.has(first.plan?.id))continue;
  if(journals.has(first.plan.id))throw Error('Multiple journals for a frozen single trial: '+first.plan.id);
  const entries=[];let prefixFailure=null;
  for(const [index,line] of readFileSync(path.join(root,file),'utf8').split('\n').entries()){
   if(!line)continue;try{entries.push(JSON.parse(line));}catch(error){prefixFailure={line:index+1,message:String(error)};break;}
  }
  journals.set(first.plan.id,{file,sha256:digest(file),entries,prefixFailure});
 }
}
const numeric=value=>Number.isFinite(value)?value:null;
const extreme=(values,fn)=>{values=values.filter(Number.isFinite);return values.length?fn(...values):null;};
const kb=(text,key)=>{const m=text?.match(new RegExp('^'+key+':\\s+(\\d+)','m'));return m?Number(m[1])*1024:null;};
const telemetry=new Map();
function samples(group){
 const key=path.dirname(group.operations)+'/telemetry-'+group.key+'.jsonl';if(telemetry.has(key))return telemetry.get(key);
 let file=key;if(!existsSync(path.join(root,file)))file+='.gz';const rows=[];let prefixFailure=null;
 if(existsSync(path.join(root,file))){const data=readFileSync(path.join(root,file));for(const [index,line] of (file.endsWith('.gz')?gunzipSync(data):data).toString().split('\n').entries()){if(!line)continue;try{rows.push(JSON.parse(line));}catch(error){prefixFailure={line:index+1,message:String(error)};break;}}}
 const result={file:rows.length?file:null,rows,prefixFailure};telemetry.set(key,result);return result;
}
function resourceSummary(group,start,end){
 const source=samples(group),rows=source.rows.filter(s=>(start===undefined||Date.parse(s.time)>=start)&&(end===undefined||Date.parse(s.time)<=end)),units=rows.flatMap(s=>Object.values(s.units??{}));
 return {source:source.file,samples:rows.length,prefixFailure:source.prefixFailure,
  scope:'Two-second samples; cgroup/process high-water values are lifetime values. Host/GPU/SSD include production and other activity.',
  minimumHostAvailableBytes:extreme(rows.map(r=>kb(r.meminfo,'MemAvailable')),Math.min),
  maximumObservedUnitMemoryCurrentBytes:extreme(units.map(u=>numeric(Number.parseInt(u.cgroup?.['memory.current']))),Math.max),
  maximumObservedUnitLifetimeMemoryPeakBytes:extreme(units.map(u=>numeric(Number.parseInt(u.cgroup?.['memory.peak']))),Math.max),
  maximumObservedProcessLifetimeHighWaterBytes:extreme(units.flatMap(u=>Object.values(u.processes??{})).map(p=>kb(p.status,'VmHWM')),Math.max),
  maximumObservedSensorMilliC:extreme(rows.flatMap(r=>Object.values(r.thermal??{})),Math.max),
  maximumObservedGlobalGpuBusyPercent:extreme(rows.flatMap(r=>Object.entries(r.gpuGlobal??{}).filter(([k])=>k.endsWith('/gpu_busy_percent')).map(([,v])=>v)),Math.max),
  maximumObservedGlobalVramBytes:extreme(rows.flatMap(r=>Object.entries(r.gpuGlobal??{}).filter(([k])=>k.endsWith('/mem_info_vram_used')).map(([,v])=>v)),Math.max),
  maximumObservedGlobalGttBytes:extreme(rows.flatMap(r=>Object.entries(r.gpuGlobal??{}).filter(([k])=>k.endsWith('/mem_info_gtt_used')).map(([,v])=>v)),Math.max),
  energyJoules:null,sandboxPeakMemoryBytes:null};
}
const stageIds=read('test-cards/builtin/engineering/ENG-evolution.json').input.stages.map(s=>s.id),conditions=[];
for(const group of groups)for(const id of group.plans){
 const plan=read('plans/'+id+'.json'),card=read(group.card).candidate,artifact=artifacts.get(id),journal=journals.get(id),ops=optional(group.operations);
 const entry=ops?.configurations.find(g=>g.key===group.key),execution=entry?.plans.find(p=>p.plan===id),conditional=group.fallbackPlans.includes(id);
 const candidate=artifact?.data.candidates?.[0],observation=candidate?.observations?.find(o=>o.testId==='ENG-evolution'&&o.variant==='reference');
 const raw=observation?.result?.engineering;
 const recorded=raw?.stages??journal?.entries.filter(e=>e.event==='engineering-stage').map(e=>e.stage)??[];
 const generationEvidence=observation?.generations??journal?.entries.filter(e=>e.event==='generation-failed')??[];
 const projection=raw?engineeringProjection(observation.result,generationEvidence):recorded.length?engineeringProjection({engineering:{stages:recorded}},generationEvidence):null;
 const budget=plan.matrix.maxNewTokens[0];
 const stages=stageIds.map(stageId=>{
  const s=recorded.find(s=>s.id===stageId),p=projection?.stages.find(s=>s.id===stageId);
  const requests=(s?.loop?.generations??[]).map(g=>({completed:true,inputTokens:numeric(g.providerResponse?.usage?.inputTokens),preparedInputTokens:numeric(g.contextUsage?.inputTokens),outputTokens:numeric(g.providerResponse?.usage?.outputTokens),reasoningTokens:numeric(g.providerResponse?.usage?.reasoningTokens),allocatedOutputTokens:g.contextUsage?.outputAllocation??g.invocation?.settings?.maxNewTokens??budget,allocatedContextTokens:g.contextUsage?.allocated??group.context,generationMs:numeric(g.metrics?.generationMs),requestInclusiveMs:numeric(g.metrics?.requestInclusiveMs),preflightMs:numeric(g.metrics?.preflightMs),termination:g.metrics?.termination??null}));
  const failed=generationEvidence.filter(g=>g.failure);
  if(s?.failure&&failed.length===1){const f=failed[0],e=f.failure.evidence??{};requests.push({completed:false,inputTokens:numeric(e.providerResponse?.usage?.inputTokens),preparedInputTokens:numeric(e.contextUsage?.inputTokens),outputTokens:numeric(e.providerResponse?.usage?.outputTokens),reasoningTokens:numeric(e.providerResponse?.usage?.reasoningTokens),allocatedOutputTokens:e.contextUsage?.outputAllocation??f.request?.maxNewTokens??budget,allocatedContextTokens:e.contextUsage?.allocated??group.context,generationMs:numeric(e.providerResponse?.timings?.provider?.outputGenerationMs),requestInclusiveMs:numeric(e.requestInclusiveMs),preflightMs:numeric(e.preflightMs),termination:e.providerResponse?.status??null});}
  const status=s?.completionStatus??(conditional&&!execution?'conditional-not-triggered':candidate?.completionStatus==='initialization-failure'?'unexecuted-initialization-failure':execution?'unmeasured-no-stage-record':entry?.failure?'unexecuted-resource-or-startup-failure':'unexecuted');
  return {id:stageId,passed:s?.passed??null,completionStatus:status,dimensions:p?.dimensions??null,checks:s?.checks??null,execution:s?.execution??null,failure:s?.failure??null,
   elapsedMs:numeric(s?.wallMs),acceptanceMs:numeric(s?.acceptanceMs),allocatedOutputTokens:budget,allocatedContextTokens:group.context,requests,costs:p?.costs??null,
   beforeDigest:s?.before?.digest??null,afterDigest:s?.after?.digest??null,changes:p?.changes??null,
   resources:s?.startedAt&&Number.isFinite(s.wallMs)?resourceSummary(group,Date.parse(s.startedAt),Date.parse(s.startedAt)+s.wallMs):null};
 });
 const attempted=stages.filter(s=>!s.completionStatus.startsWith('unexecuted')&&!['conditional-not-triggered','unmeasured-no-stage-record'].includes(s.completionStatus));
 conditions.push({plan:id,cohort:group.cohort,model:card.id,modelId:card.modelId,revision:card.revision,quantization:card.dtype,runtime:'llama.cpp / ArcanAI OpenAI-compatible',runtimeProfile:read(group.profile),guidance:plan.tests.guidance.endsWith('/none.json')?'none':'selected-skills',condition:conditional?'conditional-output4096':'primary-output8192',allocatedOutputTokens:budget,allocatedContextTokens:group.context,reasoningEnabled:false,
  artifact:artifact?{path:artifact.file,sha256:artifact.sha256}:null,journal:journal?{path:journal.file,sha256:journal.sha256,completeEntries:journal.entries.length,prefixFailure:journal.prefixFailure}:null,
  completionStatus:observation?.completionStatus??candidate?.completionStatus??(conditional&&!execution?'conditional-not-triggered':execution?'partial-evidence-only':entry?.failure?'unexecuted-resource-or-startup-failure':'unexecuted'),
  initialization:candidate?.initialization??null,initializationFailure:candidate?.failure??null,operationalFailure:entry?.failure??null,execution:execution??null,operationSource:group.operations,
  observedRuntime:entry?.observedModels??null,observedArgv:entry?.observedArgv??null,verifiedExternalArtifacts:entry?.artifactVerification??null,launchToReadySeconds:numeric(entry?.launchToReadySeconds),
  fallbackDisposition:entry?.fallbackDecisions.find(d=>d.fallbackPlan===id)??null,
  passedStages:attempted.length?stages.filter(s=>s.passed===true).length:null,attemptedStages:attempted.length,
  unexecutedStages:stages.filter(s=>s.completionStatus.startsWith('unexecuted')||s.completionStatus==='conditional-not-triggered').length,
  cumulative:projection?.cumulative??null,stages,
  journalGenerationsWithoutCompleteArtifact:artifact?null:journal?.entries.filter(e=>['generation-complete','generation-failed'].includes(e.event))??null});
}
const primary=conditions.filter(c=>c.condition==='primary-output8192'),allStages=primary.flatMap(c=>c.stages);
const coverage={primaryConditions:primary.length,newSmallPrimaryConditions:primary.filter(c=>c.cohort==='new-small-gguf').length,referencePrimaryConditions:primary.filter(c=>c.cohort==='existing-external-reference').length,
 attemptedPrimaryConditions:primary.filter(c=>c.artifact||c.journal||c.execution).length,plannedPrimaryStages:allStages.length,
 completeStages:allStages.filter(s=>['correct-completion','completed-with-failed-cases'].includes(s.completionStatus)).length,partialStages:allStages.filter(s=>['partial','human-review-required'].includes(s.completionStatus)).length,
 unexecutedStages:allStages.filter(s=>s.completionStatus.startsWith('unexecuted')).length,unknownStageRecords:allStages.filter(s=>s.completionStatus==='unmeasured-no-stage-record').length,
 passedStages:allStages.filter(s=>s.passed===true).length,measuredFailedStages:allStages.filter(s=>s.passed===false).length,unmeasuredStages:allStages.filter(s=>s.passed===null).length,
 conditionalFallbackConditionsExecuted:conditions.filter(c=>c.condition!=='primary-output8192'&&(c.artifact||c.journal||c.execution)).length};
const operationSources=[...new Set(groups.map(g=>g.operations))];
const result={schemaVersion:1,projectionRevision:'supplemental-native-stage-results-v2',campaignRevision:campaign.revision,
 reportingNotes:campaign.reportingNotes??[],
 authority:'Raw artifacts and durable journals; reporting projection only, no rescoring or pooling with historical acceptance revisions.',coverage,
 freeze:existsSync(path.join(root,base+'/manifest.json'))?{path:base+'/manifest.json',sha256:digest(base+'/manifest.json')}:null,
 statisticalScope:'One correlated project, fixed order, one trial per model/guidance/runtime/budget. No population intervals or causal skill/quantization effects.',conditions,
 stageResults:conditions.flatMap(c=>c.stages.map(s=>({plan:c.plan,cohort:c.cohort,model:c.model,modelId:c.modelId,revision:c.revision,quantization:c.quantization,runtime:c.runtime,guidance:c.guidance,condition:c.condition,artifact:c.artifact?.path??null,journal:c.journal?.path??null,...s}))),
 operations:operationSources.map(file=>({path:file,data:optional(file)})),resourceGroups:groups.map(g=>({key:g.key,cohort:g.cohort,...resourceSummary(g)})),
 exclusions:read(base+'/inventory.json').excludedOrUnavailable.map(e=>({...e,passed:null,stages:stageIds.map(id=>({id,passed:null,completionStatus:'unsupported-or-unavailable',inputTokens:null,outputTokens:null,elapsedMs:null}))})),
 onnxDisposition:'Deferred by user after repeated GPU queue faults. Earlier ONNX observations and explicit blockers remain separate; not included in GGUF primary coverage.'};
const shown=conditions.filter(c=>c.condition==='primary-output8192'||c.artifact||c.journal||c.execution);
const lines=['# Supplemental native GGUF engineering comparison','',
 `Primary coverage: ${coverage.attemptedPrimaryConditions}/${coverage.primaryConditions} model/guidance conditions attempted, including ${coverage.newSmallPrimaryConditions} small-model conditions across two separately frozen phases and ${coverage.referencePrimaryConditions} existing external references.`,
 '',`${coverage.completeStages} complete stages, ${coverage.partialStages} partial stages, ${coverage.unexecutedStages} unexecuted stages and ${coverage.unknownStageRecords} without complete stage records. Completed includes measured failures.`,
 '', '| Model / quantization | Guidance | Output | Passed / recorded attempts | Completion | Input tokens | Output tokens |',
 '| --- | --- | --- | --- | --- | --- | --- |'];
for(const c of shown)lines.push(`| ${c.model} / ${c.quantization} | ${c.guidance} | ${c.allocatedOutputTokens} | ${c.passedStages??'unavailable'} / ${c.attemptedStages} | ${c.completionStatus} | ${c.cumulative?.costs?.inputTokens??'unavailable'} | ${c.cumulative?.costs?.outputTokens??'unavailable'} |`);
lines.push('','Primary requests reserve 8192 output tokens within 32768 context; reasoning is disabled. Conditional 4096-output trajectories remain separately identified and excluded from primary coverage. Inputs are never truncated. Actual usage and unavailable totals remain distinct.','',
 'Only S1 is a blocking prerequisite. A blocked trajectory does not demonstrate eight later failures. Functional/architectural checks, visible verification and terminal completion remain separate evidence. Unexpected evaluator/load/resource failures stay unmeasured under corrected v3.','',
 'The existing external references are the same new v3 observations also shown in the interrupted ONNX supplement; count them once. Earlier historical campaigns are not pooled or rescored. The ONNX work is deferred and excluded from this GGUF comparison.','',
 'One fixed-order trial per condition and one correlated project do not justify population intervals or causal guidance claims. Different quantizations, native templates, cache/pause history and runtime profiles remain confounds. Resource samples are shared/lifetime observations, not exact stage-exclusive peaks.','',
 `[Machine-readable conditions and flat stages](${path.basename(output)}.json) · [SVG](${path.basename(output)}.svg)`,'');
for(const note of campaign.reportingNotes??[])lines.push('',note);
const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const height=150+shown.length*30,svg=[`<svg xmlns="http://www.w3.org/2000/svg" width="1120" height="${height}" viewBox="0 0 1120 ${height}" role="img" aria-labelledby="title desc">`,
 '<title id="title">Native GGUF engineering stages under corrected v3 acceptance</title>',
 '<desc id="desc">Each row is one model, guidance and budget condition. Check mark means pass, cross measured failure, question mark partial/unmeasured, dash unexecuted. Stages share one project.</desc>',
 `<rect width="1120" height="${height}" fill="white"/><g font-family="system-ui,sans-serif" fill="#17212b" font-size="12">`,
 '<text x="20" y="25" font-size="18">Supplemental engineering laboratory — native GGUF stage outcomes</text>',
 '<text x="20" y="48">Corrected v3 · llama.cpp / ArcanAI · reasoning off · 8192 output / 32768 context primary</text>',
 '<text x="20" y="70">✓ pass   × measured failure   ? partial/unmeasured   — unexecuted; functional and execution evidence are separate</text>'];
for(let i=0;i<9;i++)svg.push(`<text x="${650+i*48}" y="102">S${i+1}</text>`);
shown.forEach((c,index)=>{const y=112+index*30;svg.push(`<text x="20" y="${y+17}">${escape(c.model)} / ${escape(c.quantization)} / ${escape(c.guidance)} / ${c.allocatedOutputTokens}</text>`);c.stages.forEach((s,i)=>{const absent=s.completionStatus.startsWith('unexecuted')||s.completionStatus==='conditional-not-triggered',color=absent?'#e4e7eb':s.passed===true?'#29865f':s.passed===false?'#b74848':'#d5a13d',marker=absent?'—':s.passed===true?'✓':s.passed===false?'×':'?';svg.push(`<rect x="${644+i*48}" y="${y}" width="35" height="23" rx="3" fill="${color}"><title>${escape(s.id+': '+s.completionStatus+'; passed='+s.passed)}</title></rect><text x="${655+i*48}" y="${y+17}" fill="${absent?'#35424e':'white'}">${marker}</text>`);});});svg.push('</g></svg>','');
for(const [extension,content] of [['json',JSON.stringify(result,null,2)+'\n'],['md',lines.join('\n')],['svg',svg.join('\n')]]){const file=path.join(root,output+'.'+extension);if(process.argv.includes('--check')){if(!existsSync(file)||readFileSync(file,'utf8')!==content)throw Error('Stale GGUF projection: '+file);}else writeFileSync(file,content);}
console.log(JSON.stringify({coverage,artifacts:artifacts.size}));
