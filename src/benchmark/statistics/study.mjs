import{createHash}from'node:crypto';
import{finitePopulationInterval,executionConsistency}from'./intervals.mjs';
import{canonical}from'../test-cards/core.mjs';
const hash=v=>createHash('sha256').update(canonical(v)).digest('hex');
const median=v=>{const a=[...v].sort((a,b)=>a-b);return a.length?(a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2:null;};
function outcome(o){return o&&['correct-completion','completed-with-failed-cases'].includes(o.completionStatus)&&typeof o.passed==='boolean'?o.passed:null;}
function condition(a,c){return {model:{id:c.modelId,revision:c.revision,quantization:c.dtype,adapter:c.adapter,candidate:c.candidate},runtime:a.externalRuntime,dependency:a.dependencies,measurementRevision:a.manifest?.measurementRevision,budget:a.budget,purpose:a.purpose,outputMode:a.settings?.structuredOutput?.mode??'unspecified'};}
/** Projection only: every correctness value comes from recorded BML outcomes. */
export function analyzeReliabilityStudy(study,population,artifacts){
 if(hash(population)!==study.populationDigest||population.method!=='simple-random-without-replacement')throw Error('Population definition/design mismatch');
 const members=population.strata.flatMap(s=>s.members),rows=[];
 for(const spec of study.conditions){
  const slots=[],conditionKeys=new Set();
  for(const plan of spec.plans){
   const matches=artifacts.filter(({artifact:a})=>a.plan?.id===plan.id);
   const byRepetition=new Map();
   for(const entry of matches){const a=entry.artifact,j=a.plan.executionJob;
    if(hash(a.plan.definition)!==plan.digest||!j||!Number.isSafeInteger(j.repetition)||j.repetition<1||j.repetition>plan.repetitions||j.id!==plan.jobIds[j.repetition-1])throw Error('Unpinned plan or repetition identity: '+plan.id);
    if(byRepetition.has(j.repetition))throw Error('Duplicate repetition publication: '+plan.id);
    if(a.candidates.length!==1||a.purpose!=='discovery'||hash(a.externalRuntime)!==spec.runtimeDigest||a.budget!==spec.budget||a.dependencies?.arcanai!==study.executionDependency)throw Error('Study execution condition differs from frozen contract');
    const c=a.candidates[0];if(c.modelId!==spec.model.modelId||c.revision!==spec.model.revision||c.dtype!==spec.model.dtype)throw Error('Study model differs');
    if(c.qualification?.canonical!==false)throw Error('Study evidence must not grant canonical qualification');
    conditionKeys.add(hash(condition(a,c)));
    const expected=plan.role==='population'?members:members.filter(m=>m.testId===spec.repeatTest);
    for(const m of expected){const test=a.tests.find(t=>t.card.id===m.testId);if(!test||test.digest!==m.definitionDigest||hash(test.card)!==m.definitionDigest)throw Error('Fixture definition mismatch');}
    if(c.observations.some(o=>!expected.some(m=>m.testId===o.testId)))throw Error('Unexpected fixture observation');
    if(new Set(c.observations.map(o=>o.testId)).size!==c.observations.length)throw Error('Duplicate fixture observation');
    byRepetition.set(j.repetition,entry);
   }
   for(let repetition=1;repetition<=plan.repetitions;repetition++)slots.push({role:plan.role,plan:plan.id,repetition,entry:byRepetition.get(repetition)});
  }
  if(conditionKeys.size>1)throw Error('Incompatible execution conditions pooled inside study condition');
  const primary=slots.filter(s=>s.role==='population');if(primary.length!==1)throw Error('One prespecified primary population execution required');
  const lookup=(slot,id)=>slot.entry?.artifact.candidates[0].observations.find(o=>o.testId===id);
  const repeatSlots=[primary[0],...slots.filter(s=>s.role==='repeat')];
  const repeatObservations=repeatSlots.map(s=>lookup(s,spec.repeatTest));
  const consistency=executionConsistency(repeatObservations.map(outcome));
  const fixedOutcomeContradicted=consistency.allMeasuredAgree===false;
  const first=slots.find(s=>s.entry)?.entry?.artifact,candidate=first?.candidates?.[0];
  const sampling=candidate?.candidate?.compatibilityProfile?.profiles?.direct??candidate?.adapter?.profiles?.direct;
  const deterministicSamplingDeclared=sampling?.doSample===false&&first?.externalRuntime?.inference?.temperature===0;
  const strata=population.strata.map(stratum=>{
   const observations=stratum.members.map(m=>{const o=lookup(primary[0],m.testId);return {testId:m.testId,definitionDigest:m.definitionDigest,fixtureDigest:m.fixtureDigest,structureDigest:m.structureDigest,outcome:outcome(o),completion:o?.completionStatus??'unexecuted',score:o?.result?.trialSummary?.medianScore??o?.trialSummary?.medianScore??null,source:primary[0].entry?.ref??null,failure:o?.failure??o?.result?.failure??null};});
   const measured=observations.filter(o=>o.outcome!==null),passes=measured.filter(o=>o.outcome).length,complete=measured.length===observations.length;
   return {id:stratum.id,category:stratum.category,difficulty:stratum.difficulty,populationSize:stratum.frameSize,planned:observations.length,measured:measured.length,unmeasured:observations.length-measured.length,passes,observedFraction:measured.length?passes/measured.length:null,confidenceInterval:complete&&!fixedOutcomeContradicted&&deterministicSamplingDeclared?finitePopulationInterval(passes,measured.length,stratum.frameSize,study.confidence):null,intervalSuppression:!complete?'Incomplete primary sample; no missing-at-random assumption or optional stopping adjustment invented':fixedOutcomeContradicted?'Repeated execution contradicts fixed binary potential-outcome assumption':!deterministicSamplingDeclared?'Fixed-outcome inference unavailable for stochastic or unknown sampling controls':null,scores:{minimum:measured.some(o=>Number.isFinite(o.score))?Math.min(...measured.flatMap(o=>Number.isFinite(o.score)?[o.score]:[])):null,median:median(measured.flatMap(o=>Number.isFinite(o.score)?[o.score]:[])),maximum:measured.some(o=>Number.isFinite(o.score))?Math.max(...measured.flatMap(o=>Number.isFinite(o.score)?[o.score]:[])):null},observations};
  });
  const assessments=[],metrics=[],responses=[];
  for(const slot of slots)for(const g of slot.entry?.artifact.candidates[0].generations??[]){if(g.result){metrics.push(g.result.metrics);assessments.push(g.result.providerResponse?.structuredOutput?.status??'unavailable');responses.push(g.result);}}
  const repeatGenerations=repeatObservations.map(o=>(o?.generations??[]).flatMap(g=>g.result?[g.result.final]:[]));
  const repeatedSchemas=repeatObservations.flatMap(o=>(o?.generations??[]).flatMap(g=>g.request?.structuredOutput?[g.request.structuredOutput]:[]));
  if(new Set(repeatedSchemas.map(hash)).size>1)throw Error('Incompatible output schemas across repetitions');
  rows.push({id:spec.id,condition:slots.find(s=>s.entry)?.entry?condition(slots.find(s=>s.entry).entry.artifact,slots.find(s=>s.entry).entry.artifact.candidates[0]):null,conditionDigest:[...conditionKeys][0]??null,fixedOutcomeAssumption:{sampling:deterministicSamplingDeclared?'declared-deterministic':'stochastic-or-unknown',numericalDeterminism:'not-independently-verified',repeatedBinaryDisagreement:fixedOutcomeContradicted},plannedJobs:slots.length,publishedJobs:slots.filter(s=>s.entry).length,artifacts:slots.filter(s=>s.entry).map(s=>({path:s.entry.ref,sha256:s.entry.sha256??null,plan:s.plan,repetition:s.repetition,role:s.role})),strata,repeatedFixture:{testId:spec.repeatTest,...consistency,observations:repeatSlots.map((s,i)=>({plan:s.plan,repetition:s.repetition,outcome:outcome(repeatObservations[i]),source:s.entry?.ref??null})),uniqueVisibleAnswerSequences:repeatGenerations.filter(a=>a.length).length?new Set(repeatGenerations.filter(a=>a.length).map(hash)).size:0},measurements:{generations:metrics.length,strictStructureValid:assessments.filter(s=>s==='valid').length,structureStatuses:assessments.reduce((a,k)=>(a[k]=(a[k]??0)+1,a),{}),generatedTokens:metrics.length?metrics.reduce((n,m)=>n+(m.generatedTokens??0),0):null,tokenLimitGenerations:metrics.filter(m=>m.termination==='TOKEN_LIMIT').length,medianRequestInclusiveMs:median(metrics.flatMap(m=>typeof m.requestInclusiveMs==='number'?[m.requestInclusiveMs]:[])),medianPreflightMs:median(metrics.flatMap(m=>typeof m.preflightMs==='number'?[m.preflightMs]:[])),medianGenerationTokensPerSecond:median(metrics.flatMap(m=>typeof m.tokensPerSecond==='number'?[m.tokensPerSecond]:[])),medianValidationMs:median(metrics.flatMap(m=>typeof m.structuredValidationMs==='number'?[m.structuredValidationMs]:[]))}});
 }
 return {revision:'reliability-projection-v1',id:study.id,studyRevision:study.revision,studyDigest:hash(study),population:{id:population.id,revision:population.revision,definitionDigest:population.definitionDigest,method:population.method},confidence:study.confidence,interpretation:'Exact marginal finite-frame intervals conditional on fixed fixture potential outcomes and the recorded probability sample. Not cross-task general intelligence or simultaneous intervals. Repeated executions never increase fixture sample size.',conditions:rows};
}
