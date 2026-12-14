import{Ajv2020}from'ajv/dist/2020.js';
import outputShape from '../../../fixtures/structured-output/statistical-reliability/schedule.json';
import{it,expect}from'vitest';
import{finitePopulationInterval,hypergeometricProbability,executionConsistency}from'./intervals.mjs';
import{scheduleFrame,populationCard}from'./population';
import base from '../../../test-cards/builtin/reasoning/AR-2-2.json';
import{assertCard}from'../test-cards/core.mjs';
import{scoreReasoning,referenceAnswer}from'../gauntlets/reasoning/validators';
it('inverts exact finite-frame tails including census, extremes and missing samples',()=>{
 expect(hypergeometricProbability(10,4,3,1)).toBeCloseTo(.5,12);
 expect(finitePopulationInterval(4,4,8)).toMatchObject({lower:.625,upper:1});
 expect(finitePopulationInterval(0,4,8)).toMatchObject({lower:0,upper:.375});
 expect(finitePopulationInterval(2,4,4)).toMatchObject({lower:.5,upper:.5});
 expect(finitePopulationInterval(0,4,16)).toMatchObject({minimumSuccesses:0});
 expect(finitePopulationInterval(4,4,16)).toMatchObject({maximumSuccesses:16});
 expect(finitePopulationInterval(0,0,16)).toBe(null);
 expect(()=>finitePopulationInterval(5,4,16)).toThrow();
 expect(()=>finitePopulationInterval(1,4,3)).toThrow();
});
it('has at least declared exact coverage for every finite population outcome in small reference frames',()=>{
 for(const N of [4,8,16])for(let n=1;n<=Math.min(N,5);n++)for(let K=0;K<=N;K++){
  let mass=0,coverage=0;
  for(let k=0;k<=n;k++){const p=hypergeometricProbability(N,K,n,k),ci=finitePopulationInterval(k,n,N)!;mass+=p;if(ci.minimumSuccesses<=K&&ci.maximumSuccesses>=K)coverage+=p;}
  expect(mass).toBeCloseTo(1,10);expect(coverage+1e-10).toBeGreaterThanOrEqual(.95);
 }
});
it('separates same-fixture execution consistency from independent sample size',()=>{
 expect(executionConsistency([true,true,null])).toMatchObject({planned:3,measured:2,unmeasured:1,passes:2,confidenceInterval:null,allMeasuredAgree:true});
 expect(executionConsistency([true,false])).toMatchObject({allMeasuredAgree:false});
 expect(executionConsistency([null])).toMatchObject({observedFraction:null,allMeasuredAgree:null});
});
it('reproduces and deduplicates finite generator structures and independently validates materialized witnesses',()=>{
 const card=assertCard(base),seeds=Array.from({length:32},(_,i)=>100003+i*7919),a=scheduleFrame(card,seeds),b=scheduleFrame(card,seeds);
 expect(a).toEqual(b);expect(new Set(a.map(f=>f.structure)).size).toBe(a.length);expect(a.length).toBeLessThan(seeds.length);
 const generated=populationCard(card,a[0]!.fixture,'AR-WP5-example','test-frame');
 expect(scoreReasoning(generated.fixture,JSON.stringify(referenceAnswer(generated.fixture)))).toMatchObject({passed:true});
 expect(scoreReasoning(generated.fixture,JSON.stringify({status:'feasible',assignments:[],makespan:0}))).toMatchObject({passed:false});
});

it('native public shape admits both correct and wrong semantic schedules',()=>{
 const f=scheduleFrame(assertCard(base),[100003])[0]!.fixture;
 const validate=new Ajv2020({strict:true,allowUnionTypes:true}).compile(outputShape);
 const correct=referenceAnswer(f),wrong={status:'feasible',assignments:[],makespan:0};
 expect(validate(correct)).toBe(true);expect(validate(wrong)).toBe(true);
 expect(scoreReasoning(f,JSON.stringify(correct)).passed).toBe(true);
 expect(scoreReasoning(f,JSON.stringify(wrong)).passed).toBe(false);
});
