import test from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';
import{analyzeReliabilityStudy}from'../src/benchmark/statistics/study.mjs';
import{readReliabilityStudy}from'./reliability-study.mjs';import{hash,repositoryRoot}from'./test-card-inventory.mjs';
const read=p=>JSON.parse(readFileSync(new URL('../'+p,import.meta.url),'utf8'));
const {study,population}=readReliabilityStudy(repositoryRoot,'experiments/statistical-reliability/study.json');
function fixture(){
 const s=structuredClone(study);s.conditions=[s.conditions[0]];const c=s.conditions[0],p=c.plans[0],plan=read(p.path),runtime=read(plan.execution.runtimeConfig),members=population.strata.flatMap(s=>s.members);
 const observations=members.map(m=>({testId:m.testId,passed:true,completionStatus:'correct-completion',result:{trialSummary:{medianScore:100}},generations:[]}));
 const candidate={...c.model,candidate:read(plan.cardsDir+'/model.json').candidate,qualification:{canonical:false},observations,generations:[]};
 const artifact={plan:{id:p.id,definition:plan,executionJob:{id:p.jobIds[0],repetition:1}},purpose:'discovery',dependencies:{arcanai:s.executionDependency},budget:c.budget,externalRuntime:runtime,candidates:[candidate],tests:members.map(m=>({card:read(m.source),digest:m.definitionDigest}))};
 return {s,artifact,entries:[{artifact,ref:'docs/benchmarks/runs/fixture.json'}]};
}
test('missing primary observations remain unmeasured and suppress inference; repetitions never inflate the fixture n',()=>{
 const{ s,artifact,entries}=fixture();let a=analyzeReliabilityStudy(s,population,entries).conditions[0];
 assert.equal(a.strata[0].measured,4);assert.equal(a.strata[0].confidenceInterval.sampleSize,4);assert.equal(a.repeatedFixture.measured,1);assert.equal(a.repeatedFixture.confidenceInterval,null);
 artifact.candidates[0].observations.shift();a=analyzeReliabilityStudy(s,population,entries).conditions[0];assert.equal(a.strata[0].measured,3);assert.equal(a.strata[0].confidenceInterval,null);assert.equal(a.strata[0].unmeasured,1);
 artifact.candidates[0].observations[0].completionStatus='partial';a=analyzeReliabilityStudy(s,population,entries).conditions[0];assert.equal(a.strata[0].measured,2);
});
test('duplicate publications, altered fixtures, conditions and unapproved plans fail instead of pooling',()=>{
 let f=fixture();assert.throws(()=>analyzeReliabilityStudy(f.s,population,[...f.entries,...f.entries]),/Duplicate repetition/);
 f=fixture();f.artifact.budget++;assert.throws(()=>analyzeReliabilityStudy(f.s,population,f.entries),/condition differs/);
 f=fixture();f.artifact.tests[0].card.description='changed';assert.throws(()=>analyzeReliabilityStudy(f.s,population,f.entries),/Fixture definition/);
 f=fixture();f.artifact.plan.definition.tests.ids.pop();assert.throws(()=>analyzeReliabilityStudy(f.s,population,f.entries),/Unpinned/);
 f=fixture();f.artifact.plan.executionJob=undefined;assert.throws(()=>analyzeReliabilityStudy(f.s,population,f.entries),/repetition/);
});
test('an empty study projection produces no zero scores or qualification',()=>{
 const a=analyzeReliabilityStudy(study,population,[]);for(const c of a.conditions)for(const s of c.strata){assert.equal(s.measured,0);assert.equal(s.observedFraction,null);assert.equal(s.confidenceInterval,null);}
 assert.equal(a.studyDigest,hash(study));
});

test('changing repeated binary outcomes suppresses fixed-outcome generalization intervals',()=>{
 const f=fixture(),repeat=f.s.conditions[0].plans[1],p=read(repeat.path),r=structuredClone(f.artifact),id=f.s.conditions[0].repeatTest;
 r.plan={id:repeat.id,definition:p,executionJob:{id:repeat.jobIds[0],repetition:1}};
 r.tests=r.tests.filter(t=>t.card.id===id);r.candidates[0].observations=r.candidates[0].observations.filter(o=>o.testId===id);r.candidates[0].observations[0].passed=false;
 const a=analyzeReliabilityStudy(f.s,population,[...f.entries,{artifact:r,ref:'docs/benchmarks/runs/repeat.json'}]).conditions[0];
 assert.equal(a.repeatedFixture.allMeasuredAgree,false);assert.equal(a.strata[0].confidenceInterval,null);assert.match(a.strata[0].intervalSuppression,/contradicts/);
});

test('unavailable numerical scores remain unavailable instead of becoming zero',()=>{
 const f=fixture();for(const o of f.artifact.candidates[0].observations)o.result={};
 const s=analyzeReliabilityStudy(f.s,population,f.entries).conditions[0].strata[0];
 assert.deepEqual(s.scores,{minimum:null,median:null,maximum:null});
});
test('unexecuted repeated requests are missing evidence rather than conflicting schemas',()=>{
 const f=fixture(),c=f.s.conditions[0],p=c.plans[1],r=structuredClone(f.artifact),schema={mode:'prompted-json',schema:{type:'object'}};
 for(const o of f.artifact.candidates[0].observations)o.generations=[{request:{structuredOutput:schema},result:{final:'visible'}}];
 r.plan={id:p.id,definition:read(p.path),executionJob:{id:p.jobIds[0],repetition:1}};r.tests=r.tests.filter(t=>t.card.id===c.repeatTest);r.candidates[0].observations=r.candidates[0].observations.filter(o=>o.testId===c.repeatTest);r.candidates[0].observations[0].completionStatus='unexecuted-cancellation';
 const a=analyzeReliabilityStudy(f.s,population,[...f.entries,{artifact:r,ref:'docs/benchmarks/runs/cancelled.json'}]).conditions[0];
 assert.equal(a.repeatedFixture.measured,1);assert.equal(a.repeatedFixture.uniqueVisibleAnswerSequences,1);
});
test('explicit stochastic or unknown sampling does not establish fixed-outcome interval support',()=>{
 for(const unknown of [false,true]){
  const f=fixture(),profile=f.artifact.candidates[0].candidate.compatibilityProfile.profiles;
  if(unknown)delete profile.direct;else profile.direct.doSample=true;
  const s=analyzeReliabilityStudy(f.s,population,f.entries).conditions[0].strata[0];assert.equal(s.confidenceInterval,null);assert.match(s.intervalSuppression,/sampling/);
 }
});
test('no measured generation does not invent a measured zero-token workload',()=>{
 const a=analyzeReliabilityStudy(study,population,[]);assert.equal(a.conditions[0].measurements.generatedTokens,null);
});
