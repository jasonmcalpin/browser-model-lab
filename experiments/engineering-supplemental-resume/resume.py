#!/usr/bin/env python3
"""Operational recovery over unchanged frozen plans. No model/scorer changes."""
import datetime, fcntl, hashlib, importlib.util, json, pathlib, re, signal, subprocess, time, urllib.request
ROOT=pathlib.Path(__file__).resolve().parents[2];BASE=pathlib.Path(__file__).resolve().parent
OUT=ROOT/'docs/benchmarks/verification/engineering-supplemental-2026-12-16/resume'
spec=importlib.util.spec_from_file_location('frozen_operator',ROOT/'experiments/engineering-supplemental/operate.py');op=importlib.util.module_from_spec(spec);spec.loader.exec_module(op)
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def production():
    args=['systemctl','show',*guard['productionUnits'],'--property=Id,ActiveState,SubState,MainPID'];p=subprocess.run(args,capture_output=True,text=True,timeout=15)
    rows={};current={}
    for line in p.stdout.splitlines()+['']:
        if not line:
            if current.get('Id'):rows[current['Id']]=current
            current={}
        elif '=' in line:
            k,v=line.split('=',1);current[k]=v
    return {'time':op.now(),'exitCode':p.returncode,'services':rows,'stderr':p.stderr}
def production_available():
    request={'model':'local-fast','messages':[{'role':'user','content':'Reply with OK.'}],'temperature':0,'max_tokens':8,'stream':False,'chat_template_kwargs':{'enable_thinking':False}}
    proof={'time':op.now(),'purpose':'unscored production inference availability after new kernel fault','request':request}
    try:
        with urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:8080/v1/chat/completions',data=json.dumps(request).encode(),headers={'Content-Type':'application/json'}),timeout=30) as response:proof['response']=json.load(response)
        proof['available']=proof['response'].get('usage',{}).get('completion_tokens',0)>0
    except Exception as e:proof.update(error=str(e),available=False)
    op.record.setdefault('productionAvailability',[]).append(proof);op.save();return proof['available']
def kernel(after=None):
    args=['journalctl','-k','--no-pager','--show-cursor','-o','json']+(['--after-cursor',after] if after else ['-n','0'])
    p=subprocess.run(args,capture_output=True,text=True,timeout=10)
    if p.returncode:raise RuntimeError('RESOURCE_FAILURE: kernel watcher unavailable')
    cursor=after;entries=[]
    for line in p.stdout.splitlines():
        if line.startswith('-- cursor: '):cursor=line.removeprefix('-- cursor: ')
        elif line.strip():entries.append(json.loads(line))
    if not cursor:raise RuntimeError('RESOURCE_FAILURE: kernel watcher cursor unavailable')
    return cursor,entries

def watched_sample(label):
    global cursor,new_fault
    result=original_sample(label);cursor,entries=kernel(cursor)
    if entries:
        with (OUT/'kernel-events.jsonl').open('a') as f:
            for e in entries:f.write(json.dumps(e)+'\n')
    faults=[e for e in entries if any(re.search(pattern,str(e.get('MESSAGE','')),re.I) for pattern in guard['kernelPatterns'])]
    if faults:
        new_fault=faults;op.record.setdefault('gpuFaults',[]).append({'time':op.now(),'modelGroup':label,'entries':faults});op.save()
        raise RuntimeError('RESOURCE_FAILURE: repeated kernel GPU fault; remaining ONNX work blocked')
    return result

def main():
    global guard,cursor,new_fault,original_sample
    if (OUT/'operations.json').exists():raise RuntimeError('Refuse to overwrite recovery operations')
    freeze=json.loads((BASE/'manifest.json').read_text())
    for file,digest in freeze['files'].items():
        if sha(ROOT/file)!=digest:raise RuntimeError('Recovery frozen input changed: '+file)
    subprocess.run(['node','scripts/engineering-campaign.mjs','--campaign','experiments/engineering-supplemental/campaign.json','--check'],cwd=ROOT,check=True,stdout=subprocess.DEVNULL)
    definition=json.loads((BASE/'definition.json').read_text());guard=json.loads((BASE/'guard.json').read_text());campaign=json.loads((ROOT/definition['campaign']).read_text())
    if sha(ROOT/definition['originalOperations'])!=definition['originalOperationsSha256']:raise RuntimeError('Original interrupted operations changed')
    lock=(ROOT/'.artifacts/supplemental-operator.lock').open('a');fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
    op.check_isolation_gate()
    for unit in [op.MODEL_UNIT,op.JOB_UNIT]:
        if not op.absent(unit):raise RuntimeError('Experimental unit ownership unresolved')
    op.OUT=OUT;op.record={'startedAt':op.now(),'revision':definition['revision'],'definition':definition,'configurations':[],'cleanup':[]};op.owned={};op.child=None
    cursor,entries=kernel();op.record['initialKernelCursor']=cursor;initial_production=production();op.record['initialProduction']=initial_production
    if initial_production['exitCode']!=0 or set(initial_production['services'])!=set(guard['productionUnits']) or any(s.get('ActiveState')!='active' or s.get('SubState')!='running' or s.get('MainPID') in [None,'0'] for s in initial_production['services'].values()):raise RuntimeError('RESOURCE_FAILURE: production baseline unavailable')
    original_sample=op.sample;op.sample=watched_sample;new_fault=None;node_blocked=False;all_blocked=False
    signal.signal(signal.SIGTERM,op.interrupted);op.save()
    try:
        for selected in definition['groups']:
            g=next(g for g in campaign['groups'] if g['key']==selected['key']);entry={'key':g['key'],'runtime':g['runtime'],'plans':[],'fallbackDecisions':[]};op.record['configurations'].append(entry);op.save()
            if all_blocked or (node_blocked and g['runtime']=='node-onnx-webgpu'):
                entry['failure']='RESOURCE_FAILURE: blocked by repeated kernel GPU fault';entry['unexecutedPlans']=selected['plans'];op.save();continue
            available,hot=op.sample(g['key'])
            if available<16*1024**3 or hot:entry['failure']='RESOURCE_FAILURE: prelaunch memory/thermal guard';op.save();continue
            new_fault=None
            try:
                if g['runtime']=='external-llama-cpp':op.start_external(g,entry)
                for plan in selected['plans']:
                    op.run_plan(g,plan,entry)
                    if g['fallbackPlans']:
                        index=g['baselinePlans'].index(plan);decision=op.fallback_decision(plan);decision.update(baselinePlan=plan,fallbackPlan=g['fallbackPlans'][index]);entry['fallbackDecisions'].append(decision);op.save()
                        if decision['run']:op.run_plan(g,decision['fallbackPlan'],entry)
            except RuntimeError as error:
                entry['failure']=str(error);op.save()
                if 'ownership unresolved' in str(error) or 'cleanup unresolved' in str(error):raise
            finally:
                for unit in list(op.owned):op.cleanup(unit)
            observed=production();op.record.setdefault('productionChecks',[]).append(observed);op.save()
            if observed['services']!=initial_production['services'] or observed['exitCode']!=0:
                op.record['blocker']='Production service state changed; all remaining experiments blocked';all_blocked=True;op.save()
            if new_fault:
                node_blocked=True
                if g['runtime']=='external-llama-cpp' or not production_available():all_blocked=True
    finally:
        if op.JOB_UNIT in op.owned:
            op.control('kill','--signal=SIGINT',op.JOB_UNIT)
            if op.child is not None:
                try:op.child.wait(timeout=45)
                except subprocess.TimeoutExpired:op.control('stop',op.JOB_UNIT);op.child.wait(timeout=15)
        for unit in list(op.owned):op.cleanup(unit)
        op.record['finishedAt']=op.now();op.save()

if __name__=='__main__':main()
