#!/usr/bin/env node
/** Author population snapshots using existing trusted generators, without a model. */
import {readFileSync,writeFileSync,mkdirSync,existsSync,realpathSync,lstatSync}from'node:fs';
import {resolve,relative,dirname}from'node:path';import{pathToFileURL}from'node:url';import{randomInt}from'node:crypto';
import{Ajv2020}from'ajv/dist/2020.js';import{buildNodeRunner}from'./node-runner-build.mjs';
import{repositoryRoot as root,hash}from'./test-card-inventory.mjs';import{readBoundedJson}from'./test-card-selection.mjs';
const args=process.argv.slice(2).filter(a=>a!=="--"),flag=k=>args[args.indexOf(k)+1];
if(args.includes('--help')||args.includes('-h')){console.log('Usage: pnpm benchmark:population -- --definition file --manifest file [--draw|--check]');process.exit(0);}
if(!args.includes('--definition')||!args.includes('--manifest')||args.some(x=>x.startsWith('--')&&!['--definition','--manifest','--draw','--check'].includes(x)))throw Error('Usage: node scripts/fixture-population.mjs --definition file --manifest file [--draw|--check]');
const spec=readBoundedJson(root,flag('--definition')),manifestFile=resolve(root,flag('--manifest'));
if(relative(root,manifestFile).startsWith('..')||relative(realpathSync(root),realpathSync(dirname(manifestFile))).startsWith('..')||existsSync(manifestFile)&&lstatSync(manifestFile).isSymbolicLink())throw Error('Manifest outside repository or symbolic');
const validate=new Ajv2020({strict:true}).compile(readBoundedJson(root,'schemas/fixture-population.schema.json'));
if(!validate(spec))throw Error(JSON.stringify(validate.errors));
if(new Set(spec.strata.map(s=>s.id)).size!==spec.strata.length)throw Error('Duplicate population strata');
const destination=resolve(root,spec.cardsDirectory);
if(relative(root,destination).startsWith('..')||relative(realpathSync(root),realpathSync(dirname(destination))).startsWith('..')||existsSync(destination)&&lstatSync(destination).isSymbolicLink())throw Error('Cards outside repository or symbolic');
mkdirSync(destination,{recursive:true});if(relative(realpathSync(root),realpathSync(destination)).startsWith('..'))throw Error('Cards escape root');
if(args.includes('--draw')&&existsSync(manifestFile))throw Error('Draw manifest already exists; use --check to reproduce');
const previous=existsSync(manifestFile)?readBoundedJson(root,flag('--manifest')):undefined;
if(!previous&&!args.includes('--draw'))throw Error('Initial probability sample requires explicit --draw');
const bundle=await buildNodeRunner(root,'testing',resolve(root,'.artifacts/population-authoring'),'src/benchmark/statistics/population.ts');
const {scheduleFrame,populationCard}=await import(pathToFileURL(bundle).href);
const output={schemaVersion:1,id:spec.id,revision:spec.revision,definition:spec,definitionDigest:hash(spec),method:'simple-random-without-replacement',selection:'OS cryptographic uniform integer draws; frozen before model execution',deduplication:'schedule structure excluding cosmetic task/resource IDs; first seed retained',strata:[]};
for(const stratum of spec.strata){
 const base=readBoundedJson(root,stratum.sourceCard),seeds=Array.from({length:stratum.candidateSeeds},(_,i)=>(stratum.seedStart+i*stratum.seedStride)>>>0),frame=scheduleFrame(base,seeds);
 if(frame.length<stratum.sampleSize)throw Error('Sample exceeds unique finite frame');
 let selected=previous?.strata.find(s=>s.id===stratum.id)?.selectedIndexes;
 if(!selected){const indexes=frame.map((_,i)=>i);for(let i=indexes.length-1;i>0;i--){const j=randomInt(i+1);[indexes[i],indexes[j]]=[indexes[j],indexes[i]];}selected=indexes.slice(0,stratum.sampleSize).sort((a,b)=>a-b);}
 if(selected.length!==stratum.sampleSize||new Set(selected).size!==selected.length||selected.some(i=>!Number.isInteger(i)||i<0||i>=frame.length))throw Error('Invalid frozen sample');
 const members=selected.map(index=>{
  const f=frame[index],id=previous?.strata.find(s=>s.id===stratum.id)?.members.find(m=>m.index===index)?.testId??`AR-${spec.id}-${stratum.id}-${index}`,result=populationCard(base,f.fixture,id,spec.id),cardFile=resolve(destination,id+'.json'),bytes=JSON.stringify(result.card,null,2)+'\n';
  if(existsSync(cardFile)&&lstatSync(cardFile).isSymbolicLink())throw Error('Symbolic output card');
  if(args.includes('--check')){if(readFileSync(cardFile,'utf8')!==bytes)throw Error('Stale population card: '+id);}else if(!existsSync(cardFile))writeFileSync(cardFile,bytes,{flag:'wx'});else if(readFileSync(cardFile,'utf8')!==bytes)throw Error('Conflicting existing card: '+id);
  return {index,testId:id,testRevision:1,definitionDigest:hash(result.card),source:relative(root,cardFile),seedInput:f.seed,effectiveSeed:f.fixture.seed,generatorRevision:result.generatorRevision,fixtureId:result.fixture.id,fixtureDigest:hash(result.fixture),structureDigest:hash(f.structure)};
 });
 output.strata.push({id:stratum.id,sourceCard:stratum.sourceCard,sourceDigest:hash(base),category:base.categories[0],difficulty:base.difficulty,frameSize:frame.length,frame:frame.map((f,index)=>({index,seedInput:f.seed,effectiveSeed:f.fixture.seed,structureDigest:hash(f.structure)})),selectedIndexes:selected,members});
}
const bytes=JSON.stringify(output,null,2)+'\n';if(args.includes('--check')){if(readFileSync(manifestFile,'utf8')!==bytes)throw Error('Population manifest stale');}else writeFileSync(manifestFile,bytes,{flag:previous?'w':'wx'});
console.log(JSON.stringify({population:spec.id,strata:output.strata.map(s=>({id:s.id,frame:s.frameSize,sample:s.members.length})),verified:args.includes('--check')},null,2));
