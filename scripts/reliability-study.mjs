#!/usr/bin/env node
/** Bounded selection over authoritative raw BML artifacts. Never invokes inference. */
import{readFileSync,writeFileSync,mkdirSync}from'node:fs';import{resolve,dirname}from'node:path';import{pathToFileURL}from'node:url';
import{Ajv2020}from'ajv/dist/2020.js';import{readBoundedJson}from'./test-card-selection.mjs';import{hash,repositoryRoot}from'./test-card-inventory.mjs';
import{analyzeReliabilityStudy}from'../src/benchmark/statistics/study.mjs';
export function readReliabilityStudy(root,filename){
 const study=readBoundedJson(root,filename),validate=new Ajv2020({strict:true}).compile(readBoundedJson(root,'schemas/reliability-study.schema.json'));
 if(!validate(study))throw Error('Invalid reliability study: '+JSON.stringify(validate.errors));
 const population=readBoundedJson(root,study.population);if(hash(population)!==study.populationDigest)throw Error('Frozen population digest changed');
 if(!Array.isArray(population.strata)||population.strata.length>8||!population.strata.length)throw Error('Invalid population strata');
 if(new Set(study.conditions.map(c=>c.id)).size!==study.conditions.length)throw Error('Duplicate study conditions');
 const allMembers=new Set();
 for(const s of population.strata){
  if(!Number.isSafeInteger(s.frameSize)||s.frameSize<1||s.frameSize>512||s.frame?.length!==s.frameSize||!Array.isArray(s.members)||!s.members.length||s.members.length>s.frameSize||new Set(s.frame.map(f=>f.structureDigest)).size!==s.frameSize)throw Error('Invalid finite frame');
  if(new Set(s.selectedIndexes).size!==s.members.length||s.selectedIndexes.length!==s.members.length)throw Error('Duplicate population sample');
  for(const m of s.members){if(!s.selectedIndexes.includes(m.index)||s.frame[m.index]?.structureDigest!==m.structureDigest||allMembers.has(m.testId))throw Error('Invalid/duplicate frame member');allMembers.add(m.testId);}
 }
 for(const c of study.conditions){
  if(!allMembers.has(c.repeatTest)||c.plans.filter(p=>p.role==='population').length!==1||c.plans.find(p=>p.role==='population').repetitions!==1)throw Error('Invalid primary/repeated fixture design');
  for(const p of c.plans){const actual=readBoundedJson(root,p.path);if(actual.id!==p.id||hash(actual)!==p.digest||actual.execution.trials!==p.repetitions||p.jobIds.length!==p.repetitions)throw Error('Frozen plan changed: '+p.path);}
 }
 return {study,population};
}
export function projectReliabilityStudy(root,filename,artifacts){const{study,population}=readReliabilityStudy(root,filename);return analyzeReliabilityStudy(study,population,artifacts);}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const args=process.argv.slice(2),arg=k=>args[args.indexOf(k)+1];
 if(!args.includes('--study')||args.some(x=>x.startsWith('--')&&!['--study','--output'].includes(x)))throw Error('Usage: node scripts/reliability-study.mjs --study file [--output file]');
 const{loadArtifacts}=await import('./benchmark-artifacts.mjs');
 const result=projectReliabilityStudy(repositoryRoot,arg('--study'),loadArtifacts(repositoryRoot,'docs/benchmarks/runs'));
 const bytes=JSON.stringify(result,null,2)+'\n';
 if(args.includes('--output')){const file=resolve(repositoryRoot,arg('--output'));if(!file.startsWith(repositoryRoot+'/'))throw Error('Output outside repository');mkdirSync(dirname(file),{recursive:true});writeFileSync(file,bytes);}else process.stdout.write(bytes);
}
