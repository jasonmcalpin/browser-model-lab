/** Negative inventory checks run without model loading; invoke from repository root. */
import {readFileSync,writeFileSync,unlinkSync} from 'node:fs';
import {checkEngineeringCampaign} from '../../../../scripts/engineering-campaign.mjs';
const root=process.cwd(),manifest=JSON.parse(readFileSync('plans/engineering-mini-qwen3-8b-none.json','utf8')).tests.freeze,checks=[];
const m=checkEngineeringCampaign(root,manifest);checks.push('Current frozen source, test and model inventories match');
for(const kind of ['test','model']){
 const file=kind==='test'?'test-cards/builtin/engineering/freeze-membership-probe.json':m.plans[0].cardsDir+'/freeze-membership-probe.json';
 const card=JSON.parse(readFileSync(kind==='test'?'test-cards/builtin/engineering/ENG-comprehension.json':m.plans[0].modelSources[0],'utf8'));
 if(kind==='test')card.id='ENG-freeze-membership-probe';else{card.candidate.id+='-freeze-membership-probe';card.default=false;}
 let created=false;
 try{
  writeFileSync(file,JSON.stringify(card),{flag:'wx'});created=true;
  let rejected=false;try{checkEngineeringCampaign(root,manifest);}catch(e){rejected=e.message.includes('Frozen '+kind+' inventory membership changed');}
  if(!rejected)throw Error('Unselected '+kind+' insertion was not rejected');checks.push('Unselected '+kind+' insertion invalidates frozen membership');
 }finally{if(created)unlinkSync(file);}
}
checkEngineeringCampaign(root,manifest);checks.push('Restored inventories match without changing existing definitions');
const proof={schemaVersion:1,manifestDigest:m.manifestDigest,modelInference:false,checks};writeFileSync('docs/benchmarks/verification/engineering-lab-mini-2026-12-15/freeze-membership-release-verification.json',JSON.stringify(proof,null,2)+'\n');console.log(JSON.stringify(proof));
