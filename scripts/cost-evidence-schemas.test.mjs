import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import Ajv from 'ajv/dist/2020.js';
const ajv=new Ajv({allErrors:true,strict:false});
const pricing=ajv.compile(JSON.parse(await readFile(new URL('../schemas/pricing.schema.json',import.meta.url))));
const cost=ajv.compile(JSON.parse(await readFile(new URL('../schemas/task-cost.schema.json',import.meta.url))));
test('pricing interchange retains all cost conditions, explicit zero and unknown with version/provenance',()=>{
 const p={id:'synthetic',revision:1,kind:'unknown',currency:'USD',provenance:{source:'synthetic schema fixture',retrievedAt:'2026-12-15T00:00:00Z',effectiveFrom:'2026-12-15T00:00:00Z',effectiveUntil:null,notes:'Not market pricing'}};
 for(const kind of ['api','subscription','local','self-hosted','unknown'])assert.ok(pricing({schemaVersion:1,snapshots:[{...p,kind,...(kind==='api'?{apiRates:{inputPerMillion:null,outputPerMillion:null,cachedInputPerMillion:null,cacheWritePerMillion:null,requestMinimum:null}}:kind==='subscription'?{subscription:{periodicCharge:null,period:'month',marginalRequestCharge:null,quota:null}}:kind==='local'||kind==='self-hosted'?{resources:[]}: {})}]}));
 p.apiRates={inputPerMillion:0,outputPerMillion:null,cachedInputPerMillion:null,cacheWritePerMillion:null,requestMinimum:null};assert.ok(pricing({schemaVersion:1,snapshots:[p]}));
 delete p.provenance;assert.equal(pricing({schemaVersion:1,snapshots:[p]}),false);
});
test('task-cost interchange requires separate measurements, estimates and reported-charge records',()=>{
 const observation={schemaVersion:1,id:'synthetic',profileId:'fixture',task:{id:'task',revision:'1',scope:'task',complete:false},sources:[{artifact:'synthetic.json',sha256:'a'.repeat(64)}],attempts:[{id:'attempt',status:'partial',measuredUsage:{inputTokens:null,outputTokens:0,cachedInputTokens:null,cacheWriteTokens:null,reasoningTokens:null},estimatedCost:{amount:null,currency:'USD',pricingId:'unknown',pricingRevision:1,pricingDigest:'b'.repeat(64),formula:'unavailable',limitations:['No price']},reportedCharge:{amount:null,currency:'USD',source:'unavailable',observedAt:'2026-12-15T00:00:00Z'}}]};
 assert.ok(cost(observation));delete observation.attempts[0].reportedCharge;assert.equal(cost(observation),false);
});
