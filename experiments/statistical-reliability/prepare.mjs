/** Data materialization only. Plan execution remains with benchmark:plan/operate.py. */
import{readFileSync,writeFileSync}from'node:fs';import{expandEvaluationPlan}from'../../scripts/evaluation-plan-lib.mjs';import{hash}from'../../scripts/test-card-inventory.mjs';
const check=process.argv.includes('--check');
const emit=(p,bytes)=>{if(check){if(readFileSync(p,'utf8')!==bytes)throw Error('Stale campaign projection: '+p);}else writeFileSync(p,bytes);};
const read=p=>JSON.parse(readFileSync(p,'utf8')),campaign=read('experiments/statistical-reliability/campaign-definition.json'),population=read(campaign.population);
// Historical campaign identity is definition-owned, not the current SDK install.
if(typeof campaign.executionDependency!=='string'||!/^github:jasonmcalpin\/ArcanAI#[0-9a-f]{40}$/.test(campaign.executionDependency))throw Error('Campaign requires an immutable ArcanAI executionDependency');
const members=population.strata.flatMap(s=>s.members),repeatTest=members[0].testId;
const study={schemaVersion:1,id:campaign.id,revision:campaign.revision,population:campaign.population,populationDigest:hash(population),executionDependency:campaign.executionDependency,confidence:campaign.confidence,conditions:[]};
for(const c of campaign.conditions){
 const model=read(c.card).candidate,profile=read(c.runtime),plans=[];
 for(const role of c.repeatExecutions?['population','repeat']:['population']){
  const selected=role==='population'?members:members.filter(m=>m.testId===repeatTest),id='reliability-mini-'+c.id+'-'+role;
  const plan={schemaVersion:1,id,cardsDir:c.card.slice(0,c.card.lastIndexOf('/')),purpose:'discovery',suites:['tests'],tests:{folder:population.definition.cardsDirectory,ids:selected.map(m=>m.testId+'@'+m.testRevision),structuredOutput:{mode:c.mode,schemas:Object.fromEntries(selected.map(m=>[m.testId+'@'+m.testRevision,'fixtures/structured-output/statistical-reliability/schedule.json']))}},execution:{runtime:['node'],mode:'headless',cache:'reuse',trials:role==='population'?1:c.repeatExecutions,maxJobs:role==='population'?1:c.repeatExecutions,runtimeConfig:c.runtime},matrix:{maxNewTokens:[c.budget]},output:{retainTranscripts:true,publishCatalog:false,directory:'docs/benchmarks/runs'}};
  const path='plans/'+id+'.json';emit(path,JSON.stringify(plan,null,2)+'\n');plans.push({id,path,digest:hash(plan),role,repetitions:plan.execution.trials,jobIds:expandEvaluationPlan(plan,[model.id]).jobs.map(j=>j.id)});
 }
 const op={id:'wp5-'+c.id,groups:[{key:c.operatorKey,context:profile.context,profile:c.runtime,card:c.card,plans:plans.map(p=>p.id)}]};
 emit('experiments/statistical-reliability/campaign-'+c.id+'.json',JSON.stringify(op,null,2)+'\n');
 study.conditions.push({id:c.id,runtimeDigest:hash(profile),budget:c.budget,model:{modelId:model.modelId,revision:model.revision,dtype:model.dtype},repeatTest,plans});
}
emit('experiments/statistical-reliability/study.json',JSON.stringify(study,null,2)+'\n');

console.log(check?"Campaign projections reproduce exactly":"Campaign projections generated");
