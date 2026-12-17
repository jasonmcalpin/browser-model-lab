/** Supplemental projection v2: add operational-continuation, execution and runtime detail.
 * Acceptance and every recorded pass/null value remain unchanged. No rescoring.
 */
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'../..');
const stem='docs/benchmarks/engineering-supplemental-2026-12-16';
const evidence='docs/benchmarks/verification/engineering-supplemental-2026-12-16';
const read=f=>JSON.parse(readFileSync(path.join(root,f),'utf8'));
const optional=f=>existsSync(path.join(root,f))?read(f):null;
const sha=f=>createHash('sha256').update(readFileSync(path.join(root,f))).digest('hex');
const check=process.argv.includes('--check');
const baseRun=spawnSync(process.execPath,['--max-old-space-size=8192','experiments/engineering-supplemental/report.mjs',...(check?['--check']:[])],{cwd:root,encoding:'utf8'});
if(baseRun.status!==0)throw Error(baseRun.stderr||baseRun.stdout);
const result=read(stem+'.generated.json'),campaign=read('experiments/engineering-supplemental/campaign.json');
const versions=read(evidence+'/runtime-versions.json');
const operations=[{path:evidence+'/operations.json',data:optional(evidence+'/operations.json'),phase:'original'},
 {path:evidence+'/resume/operations.json',data:optional(evidence+'/resume/operations.json'),phase:'guarded-continuation'}].filter(o=>o.data);
const continuation=read('experiments/engineering-supplemental-resume/definition.json');
const prefix=f=>{
 const text=readFileSync(path.join(root,f),'utf8'),entries=[];
 for(const line of text.split('\n')){if(!line)continue;try{entries.push(JSON.parse(line));}catch{break;}}
 return entries;
};
const telemetry=new Map();
function samples(group,phase){
 const key=phase+'/'+group;if(telemetry.has(key))return telemetry.get(key);
 let file=evidence+(phase==='original'?'':'/resume')+'/telemetry-'+group+'.jsonl';
 if(!existsSync(path.join(root,file)))file+='.gz';
 let rows=[];
 if(existsSync(path.join(root,file))){const bytes=readFileSync(path.join(root,file));for(const line of (file.endsWith('.gz')?gunzipSync(bytes):bytes).toString().split('\n')){if(!line)continue;try{rows.push(JSON.parse(line));}catch{break;}}}
 const value={file:rows.length?file:null,rows};telemetry.set(key,value);return value;
}
const number=x=>Number.isFinite(x)?x:null;
const extreme=(values,fn)=>{values=values.filter(Number.isFinite);return values.length?fn(...values):null;};
const kb=(text,key)=>{const m=text?.match(new RegExp('^'+key+':\\s+(\\d+)','m'));return m?Number(m[1])*1024:null;};
function resources(group,phase,start,end){
 const {file,rows}=samples(group,phase);
 const selected=rows.filter(s=>Date.parse(s.time)>=start&&Date.parse(s.time)<=end),units=selected.flatMap(s=>Object.values(s.units??{}));
 return {source:file,phase,samples:selected.length,scope:'Two-second samples during the recorded stage; unit/process high-water values are lifetime measurements. Host/GPU include production.',
  minimumHostAvailableBytes:extreme(selected.map(s=>kb(s.meminfo,'MemAvailable')),Math.min),
  maximumObservedUnitMemoryCurrentBytes:extreme(units.map(u=>number(Number.parseInt(u.cgroup?.['memory.current']))),Math.max),
  maximumObservedUnitLifetimeMemoryPeakBytes:extreme(units.map(u=>number(Number.parseInt(u.cgroup?.['memory.peak']))),Math.max),
  maximumObservedProcessLifetimeHighWaterBytes:extreme(units.flatMap(u=>Object.values(u.processes??{})).map(p=>kb(p.status,'VmHWM')),Math.max),
  maximumSensorMilliC:extreme(selected.flatMap(s=>Object.values(s.thermal??{})),Math.max),
  energyJoules:null,sandboxPeakMemoryBytes:null};
}
let preserved=0;
for(const condition of result.conditions){
 const group=campaign.groups.find(g=>g.key===condition.group),card=read(group.card).candidate;
 const matching=operations.flatMap(o=>o.data.configurations.filter(g=>g.key===condition.group).flatMap(g=>g.plans.filter(p=>p.plan===condition.plan).map(p=>({o,g,p}))));
 if(matching.length>1)throw Error('Multiple executions for one frozen single trial: '+condition.plan);
 const actual=matching[0];
 const blocking=operations.flatMap(o=>o.data.configurations.filter(g=>g.key===condition.group&&(g.unexecutedPlans??[]).includes(condition.plan)).map(g=>({o,g})))[0];
 condition.operationalPhase=actual?.o.phase??blocking?.o.phase??null;
 condition.operationSource=actual?.o.path??blocking?.o.path??null;
 condition.execution=actual?.p??null;
 condition.operationalFailure=actual?.g.failure??blocking?.g.failure??condition.operationalFailure;
 condition.interruption=continuation.interruptedPlans.includes(condition.plan)?{classification:'operator-cancellation',reason:continuation.reason,originalPlanRetained:true,retried:false}:null;
 condition.fallbackDisposition=actual?.g.fallbackDecisions?.find(d=>d.fallbackPlan===condition.plan)??condition.fallbackDisposition;
 condition.runtimeDetails={node:versions.node,transformersJs:condition.runtime==='node-onnx-webgpu'?versions.transformersJs:null,
  onnxRuntime:condition.runtime==='node-onnx-webgpu'?versions.onnxVersions:null,
  arcanai:versions.arcanai,modulePrecisions:card.compatibilityProfile.runtime.dtype,
  externalProfile:group.profile?read(group.profile):null,
  observedRuntime:actual?.g.observedModels??null,observedArgv:actual?.g.observedArgv??null,
  verifiedExternalArtifacts:actual?.g.artifactVerification??null,
  timingScope:condition.runtime==='node-onnx-webgpu'?'Node engine-call elapsed includes local provider preparation; request-inclusive time includes BML preflight.':'External provider output-generation timing where available; request-inclusive time recorded separately.'};
 const artifact=condition.artifact?read(condition.artifact.path):null;
 const observation=artifact?.candidates?.[0]?.observations?.find(o=>o.testId==='ENG-evolution'&&o.variant==='reference');
 const rawStages=observation?.result?.engineering?.stages??(condition.journal?prefix(condition.journal.path).filter(e=>e.event==='engineering-stage').map(e=>e.stage):[]);
 for(const stage of condition.stages){
  const raw=rawStages.find(s=>s.id===stage.id);
  if(stage.passed!==(raw?.passed??null))throw Error('Projection would change recorded stage acceptance: '+condition.plan+'/'+stage.id);
  preserved++;
  stage.execution=raw?.execution??null;
  stage.visibleVerificationObserved=typeof raw?.execution?.verificationInvocations==='number'?raw.execution.verificationInvocations>0:null;
  stage.terminalReplyObserved=typeof raw?.execution?.terminalReply==='boolean'?raw.execution.terminalReply:null;
  stage.runtime=condition.runtime;stage.quantization=condition.quantization;
  stage.modulePrecisions=card.compatibilityProfile.runtime.dtype;
  if(blocking&&!raw){stage.completionStatus='unexecuted-resource-blocker';stage.operationalFailure=blocking.g.failure;}
  if(actual&&raw?.startedAt&&Number.isFinite(raw.wallMs))stage.resources=resources(condition.group,actual.o.phase,Date.parse(raw.startedAt),Date.parse(raw.startedAt)+raw.wallMs);
  const messages=[raw?.failure?.message,...(raw?.checks??[]).map(c=>c.failure?.original?.error)].filter(Boolean).join('\n');
  stage.resourceSymptom=/device.*lost|out.of.memory|map_async|kernel GPU fault/i.test(messages)?{symptom:/device.*lost|map_async/i.test(messages)?'gpu-device-lost':'resource-failure',rootCause:'not-established',scope:'derived symptom only; original classification and acceptance unchanged'}:null;
 }
 if(blocking&&!artifact)condition.completionStatus='unexecuted-resource-blocker';
 condition.attemptedStages=condition.stages.filter(s=>!s.completionStatus.startsWith('unexecuted')&&s.completionStatus!=='conditional-not-triggered'&&s.completionStatus!=='unmeasured-no-stage-record').length;
 condition.passedStages=condition.attemptedStages?condition.stages.filter(s=>s.passed===true).length:null;
 condition.unexecutedStages=condition.stages.filter(s=>s.completionStatus.startsWith('unexecuted')||s.completionStatus==='conditional-not-triggered').length;
}
const primary=result.conditions.filter(c=>c.condition==='primary-output8192');
const allStages=primary.flatMap(c=>c.stages);
result.projectionRevision='supplemental-stage-results-v2';
result.projectionChange={kind:'reporting only',reason:'Join separately frozen operational continuation and retain execution/runtime detail omitted by the original frozen projection.',recordedStageAcceptancePreserved:preserved,changedAcceptanceValues:0};
result.runtimeVersions=versions;
result.operationsComplete=undefined;
result.operationalPhases=operations.map(o=>({phase:o.phase,path:o.path,sha256:sha(o.path),startedAt:o.data.startedAt,finishedAt:o.data.finishedAt??null,cleanup:o.data.cleanup,gpuFaults:o.data.gpuFaults??[],productionChecks:o.data.productionChecks??[],productionAvailability:o.data.productionAvailability??[]}));
result.coverage={primaryConditions:primary.length,attemptedPrimaryConditions:primary.filter(c=>c.artifact||c.journal||c.execution).length,
 primaryStages:allStages.length,passedStages:allStages.filter(s=>s.passed===true).length,measuredFailedStages:allStages.filter(s=>s.passed===false).length,
 completeStages:allStages.filter(s=>['correct-completion','completed-with-failed-cases'].includes(s.completionStatus)).length,
 partialStages:allStages.filter(s=>['partial','human-review-required'].includes(s.completionStatus)).length,
 unexecutedStages:allStages.filter(s=>s.completionStatus.startsWith('unexecuted')).length,
 unknownStageRecords:allStages.filter(s=>s.completionStatus==='unmeasured-no-stage-record').length,
 conditionalFallbackConditionsExecuted:result.conditions.filter(c=>c.condition!=='primary-output8192'&&(c.artifact||c.journal||c.execution)).length};
result.completionDisposition=result.coverage.attemptedPrimaryConditions===result.coverage.primaryConditions?'all primary conditions attempted; inspect partial/unexecuted stage coverage':'explicit blockers leave primary conditions unexecuted';
result.stageResults=result.conditions.flatMap(c=>c.stages.map(s=>({plan:c.plan,condition:c.condition,model:c.model,modelId:c.modelId,revision:c.revision,runtime:c.runtime,quantization:c.quantization,guidance:c.guidance,operationalPhase:c.operationalPhase,artifact:c.artifact?.path??null,journal:c.journal?.path??null,...s})));
const shown=result.conditions.filter(c=>c.condition==='primary-output8192'||c.artifact||c.journal||c.execution);
const lines=['# Supplemental engineering campaign — comparative observations','',
 `Projection v2 preserves all ${preserved} primary/conditional stage acceptance values. It adds operational-continuation, execution and runtime detail; no rescoring.`,
 '',`Primary coverage: ${result.coverage.attemptedPrimaryConditions}/${primary.length} conditions attempted; ${result.coverage.completeStages} complete stages, ${result.coverage.partialStages} partial stages, ${result.coverage.unexecutedStages} unexecuted stages, ${result.coverage.unknownStageRecords} without a complete stage record. Completed stages include measured failures.`,
 '', '| Model/runtime condition | Guidance | Output | Passed / recorded attempts | Completion | Input tokens | Output tokens |',
 '| --- | --- | --- | --- | --- | --- | --- |'];
for(const c of shown)lines.push(`| ${c.group} | ${c.guidance} | ${c.allocatedOutputTokens} | ${c.passedStages??'unavailable'} / ${c.attemptedStages} | ${c.completionStatus} | ${c.cumulative?.costs?.inputTokens??'unavailable'} | ${c.cumulative?.costs?.outputTokens??'unavailable'} |`);
lines.push('','Only S1 is a blocking prerequisite. A blocked trajectory does not demonstrate failures at S2–S9. Unknown/load/device-lost outcomes remain unmeasured. Execution records expose visible verification and terminal reply separately from functional checks. Totals remain unavailable where interrupted request accounting is incomplete.','',
 'The recovered kernel GPU fault caused a safety pause and separately frozen guarded continuation. Recurrence blocks remaining ONNX conditions. Production inference checks and original service PIDs are retained independently from benchmark outcomes. The interrupted trajectory was not retried.','',
 'Primary requests reserve 8192 output / 32768 context tokens with reasoning off. Any executed 4096-output fallback is a separate condition; unused fallbacks remain explicit null stages and are excluded from primary coverage. Actual token-ID usage is distinct from allocations.','',
 'One embedded project and one fixed-order trajectory per condition do not justify population intervals, causal skill effects or format-only performance claims. Node engine-call timings and external provider decode timings have different scopes; use recorded request/stage wall time for an end-to-end view. Resources are sampled/shared, not exact stage-exclusive peaks.','',
 `[Machine-readable conditions and flat stage records](${path.basename(stem)}.results-v2.json) · [SVG](${path.basename(stem)}.results-v2.svg) · [Frozen original projection](${path.basename(stem)}.generated.json)`,'');
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const height=150+shown.length*30,svg=[`<svg xmlns="http://www.w3.org/2000/svg" width="1120" height="${height}" viewBox="0 0 1120 ${height}" role="img" aria-labelledby="title desc">`,
 '<title id="title">Supplemental engineering laboratory, corrected v3 acceptance</title>',
 '<desc id="desc">Each row is one model/runtime/guidance condition. A check mark is a pass, a cross is a measured stage failure, a question mark is partial or unmeasured, and a dash is unexecuted. Stages share one project.</desc>',
 `<rect width="1120" height="${height}" fill="white"/><g font-family="system-ui,sans-serif" fill="#17212b" font-size="12">`,
 '<text x="20" y="25" font-size="18">Supplemental engineering laboratory — recorded stage outcomes</text>',
 '<text x="20" y="48">Corrected v3 · Node ONNX/WebGPU and external Qwen · reasoning off · one correlated project</text>',
 '<text x="20" y="70">✓ pass   × measured failure   ? partial/unmeasured   — unexecuted; inspect execution criteria separately</text>'];
for(let i=0;i<9;i++)svg.push(`<text x="${650+i*48}" y="102">S${i+1}</text>`);
shown.forEach((c,index)=>{const y=112+index*30;svg.push(`<text x="20" y="${y+17}">${esc(c.group)} / ${esc(c.guidance)} / ${c.allocatedOutputTokens}</text>`);c.stages.forEach((s,i)=>{const unexecuted=s.completionStatus.startsWith('unexecuted')||s.completionStatus==='conditional-not-triggered';const color=unexecuted?'#e4e7eb':s.passed===true?'#29865f':s.passed===false?'#b74848':'#d5a13d';const marker=unexecuted?'—':s.passed===true?'✓':s.passed===false?'×':'?';svg.push(`<rect x="${644+i*48}" y="${y}" width="35" height="23" rx="3" fill="${color}"><title>${esc(s.id+': '+s.completionStatus+'; passed='+s.passed)}</title></rect><text x="${655+i*48}" y="${y+17}" fill="${unexecuted?'#35424e':'white'}">${marker}</text>`);});});
svg.push('</g></svg>','');
for(const [ext,content] of [['json',JSON.stringify(result,null,2)+'\n'],['md',lines.join('\n')],['svg',svg.join('\n')]]){
 const file=path.join(root,stem+'.results-v2.'+ext);
 if(check){if(!existsSync(file)||readFileSync(file,'utf8')!==content)throw Error('Stale v2 projection: '+file);}else writeFileSync(file,content);
}
console.log(JSON.stringify({coverage:result.coverage,preservedStageAcceptance:preserved,operationsFinished:operations.every(o=>Boolean(o.data.finishedAt))}));
