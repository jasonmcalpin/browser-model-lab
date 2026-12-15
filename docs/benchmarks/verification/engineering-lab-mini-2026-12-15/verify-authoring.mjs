/** Run from repository root after pnpm build. Authoring only: no inference. */
import {spawn,execFileSync} from 'node:child_process';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {chromium} from 'playwright-core';
import {assertCard,preview} from '../../../../src/benchmark/test-cards/core.mjs';
const directory='docs/benchmarks/verification/engineering-lab-mini-2026-12-15';
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4177','--strictPort'],{stdio:'ignore'});
const checks=[];let browser;
const check=(v,label)=>{if(!v)throw Error(label);checks.push(label);};
try{
 for(let n=0;n<100;n++){try{if((await fetch('http://127.0.0.1:4177/')).ok)break;}catch{}if(server.exitCode!==null)throw Error('Preview server failed');await new Promise(r=>setTimeout(r,100));}
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});const page=await browser.newPage();const errors=[],requests=[];page.on('request',r=>requests.push(r.url()));page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:4177/',{waitUntil:'networkidle'});const b=page.locator('#test-builder');await b.getByLabel('Search tests',{exact:true}).fill('ENG-evolution');
 await b.getByRole('button',{name:/^ENG-evolution@1/}).click();const editor=b.getByLabel('Declarative card JSON',{exact:true});const card=assertCard(JSON.parse(await editor.inputValue()));check(card.input.kind==='engineering','Existing inventory discovers engineering scenario');
 card.id='ENG-browser-authored-verification';card.title='Browser-authored engineering diagnostic';await editor.fill(JSON.stringify(card,null,2));
 check(!(await b.getByTestId('model-visible-preview').innerText()).includes('replaceable-render'),'Hidden architectural oracle absent from preview');check((await b.getByTestId('model-visible-preview').innerText()).includes('S9-extension'),'Stage requirements remain discoverable');
 check(await b.getByRole('button',{name:'Check example answer',exact:true}).isDisabled(),'Answer-only scoring cannot substitute for project acceptance');
 const downloadPromise=page.waitForEvent('download');await b.getByRole('button',{name:'Export card',exact:true}).click();const download=await downloadPromise;mkdirSync('.artifacts/wp7-authoring',{recursive:true});const file='.artifacts/wp7-authoring/browser-card.json';await download.saveAs(file);
 const exported=assertCard(JSON.parse(readFileSync(file,'utf8')));check(exported.id===card.id,'Export retains edited identity in authoritative schema');check(!JSON.stringify(preview(exported)).includes('replaceable-render'),'CLI preview preserves oracle boundary');
 execFileSync(process.execPath,['scripts/test-cards.mjs','validate','--file',file],{stdio:'pipe'});check(true,'CLI validates browser-exported scenario without a model');check(errors.length===0,'No application errors');
 await page.goto('http://127.0.0.1:4177/?view=dashboard',{waitUntil:'networkidle'});
 await page.getByTestId('observation-count').waitFor();
 const origin=JSON.parse(readFileSync('experiments/engineering-lab/recovery-tests/ENG-retirement-continuation.json','utf8')).input.origin;
 await page.getByLabel('Search model, test, revision or artifact').fill(origin.artifact);
 if(!(await page.getByLabel('Fixture variant',{exact:true}).isVisible()))await page.getByText('Runtime, hardware and resource conditions',{exact:true}).click();
 await page.getByLabel('Fixture variant',{exact:true}).selectOption('reference');
 await page.getByLabel('Engineering guidance',{exact:true}).selectOption('architecture-refactoring-19ae350d');
 const records=page.getByRole('region',{name:'Recorded observations'});check(await records.getByRole('checkbox').count()===1,'Fixture variant and guidance isolate the recorded reference trajectory');
 check((await records.innerText()).includes('Variant reference'),'Observation rows expose variant identity');
 await records.getByRole('button',{name:/Inspect evidence for/}).click();const trajectory=page.getByRole('region',{name:'Engineering trajectory'});await trajectory.waitFor();
 check((await trajectory.innerText()).includes('terminalReply'),'Engineering details expose independent execution criteria');
 await trajectory.getByText('Cumulative engineering observations',{exact:true}).click();
 check((await trajectory.innerText()).includes('resource-failure')||(await page.getByRole('region',{name:'Evidence details'}).innerText()).includes('RESOURCE_FAILURE'),'Partial resource evidence remains inspectable');
 await page.setViewportSize({width:390,height:844});
 check(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),'Engineering tables contain mobile overflow');
 check(!requests.some(url=>/\.onnx|\.gguf|\/v1\/|\/api\/chat/.test(url)),'Authoring and inspection issue no model-loading or inference requests');
 check(errors.length===0,'No application errors after engineering inspection');
 await page.screenshot({path:directory+'/engineering-mobile.png',fullPage:false});
 writeFileSync(directory+'/authoring-verification.json',JSON.stringify({schemaVersion:1,browser:browser.version(),modelInference:false,checks,errors},null,2)+'\n');console.log(JSON.stringify(checks));
}finally{await browser?.close();server.kill('SIGTERM');}
